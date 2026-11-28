import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../models/db';
import { Landmark, Loader2, Tag, Globe, X, Plus, CheckCircle2, Search, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../logic/utils';
import { CURRENCY_OPTIONS, CurrencyInfo } from '../constants/currencies';
import { useToast } from '../context/ToastContext';

const TOTAL_STEPS = 3;

const STEP_LABELS: Record<number, string> = {
  1: 'Profile & Currency',
  2: 'First Account',
  3: 'Categories & Tags',
};

const QUICK_ACCOUNT_PRESETS: Record<'BANK' | 'CASH' | 'CREDIT_CARD', string[]> = {
  BANK: ['Primary Bank', 'Checking Account', 'Savings Account'],
  CASH: ['Cash Wallet', 'Petty Cash'],
  CREDIT_CARD: ['Primary Credit Card', 'Travel Card'],
};

function detectDefaultCurrency(): CurrencyInfo {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = navigator.language || '';
    if (tz.includes('Kolkata') || tz.includes('Calcutta') || lang.endsWith('-IN')) {
      return CURRENCY_OPTIONS.find(c => c.code === 'INR') || CURRENCY_OPTIONS[0];
    }
    if (tz.includes('London') || lang === 'en-GB') {
      return CURRENCY_OPTIONS.find(c => c.code === 'GBP') || CURRENCY_OPTIONS[0];
    }
    if (tz.includes('Tokyo') || lang.startsWith('ja')) {
      return CURRENCY_OPTIONS.find(c => c.code === 'JPY') || CURRENCY_OPTIONS[0];
    }
    if (tz.includes('Sydney') || tz.includes('Melbourne') || lang === 'en-AU') {
      return CURRENCY_OPTIONS.find(c => c.code === 'AUD') || CURRENCY_OPTIONS[0];
    }
    if (tz.includes('Toronto') || tz.includes('Vancouver') || lang === 'en-CA') {
      return CURRENCY_OPTIONS.find(c => c.code === 'CAD') || CURRENCY_OPTIONS[0];
    }
    if (tz.includes('Singapore') || lang === 'en-SG') {
      return CURRENCY_OPTIONS.find(c => c.code === 'SGD') || CURRENCY_OPTIONS[0];
    }
    if (tz.includes('Dubai') || lang === 'ar-AE') {
      return CURRENCY_OPTIONS.find(c => c.code === 'AED') || CURRENCY_OPTIONS[0];
    }
    if (tz.startsWith('Europe/')) {
      return CURRENCY_OPTIONS.find(c => c.code === 'EUR') || CURRENCY_OPTIONS[0];
    }
  } catch {
    // Fallback to USD
  }
  return CURRENCY_OPTIONS.find(c => c.code === 'USD') || CURRENCY_OPTIONS[0];
}

export default function SetupAccount() {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const navigate = useNavigate();
  const { user, updateProfileName } = useAuth();

  // Step 1: Profile & Currency
  const initialCurrency = useMemo(() => detectDefaultCurrency(), []);
  const [profileName, setProfileName] = useState(user?.displayName || '');
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyInfo>(initialCurrency);
  const [currency, setCurrency] = useState(initialCurrency.symbol);
  const [searchQuery, setSearchQuery] = useState('');

  // Step 2: First Account
  const [bankName, setBankName] = useState('');
  const [accountLast4, setAccountLast4] = useState('');
  const [startingBalance, setStartingBalance] = useState('');
  const [type, setType] = useState<'BANK' | 'CASH' | 'CREDIT_CARD'>('BANK');

  // Step 3: Categories & Tags
  const [selectedCats, setSelectedCats] = useState<string[]>([
    'Food', 'Transport', 'Rent', 'Shopping', 'Bills', 'Entertainment', 'Salary', 'Groceries', 'Travel', 'Health', 'Other',
  ]);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    'Personal', 'Household', 'Miscellaneous', 'Want', 'Need',
  ]);
  const [newCat, setNewCat] = useState('');
  const [newTag, setNewTag] = useState('');

  const filteredCurrencies = CURRENCY_OPTIONS.filter(c =>
    c.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const saveUserSetting = async (key: string, value: any) => {
    const existing = await db.userSettings.where('key').equals(key).first();
    if (existing && existing.id) {
      await db.userSettings.update(existing.id, { value });
    } else {
      await db.userSettings.add({ key, value });
    }
  };

  const completeSetup = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveUserSetting('currency', currency);
      await saveUserSetting('currency_country', selectedCurrency.country);

      const rawBalance = parseFloat(startingBalance);
      const balance = isNaN(rawBalance) ? 0 : rawBalance;
      const finalBalance = type === 'CREDIT_CARD' ? -Math.abs(balance) : balance;

      await db.accounts.add({
        bankName: bankName.trim() || (type === 'CASH' ? 'Cash Wallet' : 'Primary Account'),
        accountLast4: type === 'CASH' ? '' : (accountLast4 || '0000'),
        startingBalance: finalBalance,
        startingBalanceDate: new Date(),
        type,
      });

      await db.tags.clear();
      await db.tags.bulkAdd(selectedTags.map((name, index) => ({ name, sortOrder: index })));

      await db.categories.clear();
      await db.categories.bulkAdd(selectedCats.map((name, index) => ({ name, sortOrder: index })));

      if (user) {
        localStorage.setItem(`onboardingComplete_${user.uid}`, 'true');
      }
      await saveUserSetting('setupComplete', true);

      navigate('/', { replace: true });
    } catch (error) {
      console.error('Failed to setup account:', error);
      toast.error('An error occurred while saving your setup. Please try again.');
      setIsSaving(false);
    }
  };

  const handleNext = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (step === 1) {
      if (!profileName.trim()) {
        toast.error('Please enter your name to continue.');
        return;
      }
      if (profileName.trim() !== (user?.displayName || '')) {
        await updateProfileName(profileName.trim());
      }
      setStep(2);
    } else if (step === 2) {
      if (!bankName.trim()) {
        toast.error('Please enter an account name or tap "Skip with Cash Wallet".');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      await completeSetup();
    }
  };

  const handleSkipAccount = () => {
    setType('CASH');
    setBankName('Cash Wallet');
    setAccountLast4('');
    setStartingBalance('0');
    setStep(3);
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(s => s - 1);
    }
  };

  return (
    <div className="fixed inset-0 bg-white dark:bg-[#060608] flex flex-col z-[200] overflow-hidden antialiased">
      <div className="flex-1 flex flex-col max-w-md w-full mx-auto p-5 pt-6 relative h-full">
        {/* Header with Back Button & Step Progress */}
        <div className="flex items-center justify-between mb-3 flex-shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors py-1 pr-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <div />
          )}
          <span className="text-[12px] font-semibold text-neutral-500 dark:text-neutral-400">
            Step {step} of {TOTAL_STEPS} · {STEP_LABELS[step]}
          </span>
        </div>

        <div className="flex items-center gap-2 mb-5 flex-shrink-0">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-all duration-300',
                step >= s ? 'bg-brand-green' : 'bg-neutral-200 dark:bg-[#1E1E24]'
              )}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col h-full min-h-0"
            >
              <div className="w-11 h-11 bg-brand-green/10 border border-brand-green/20 rounded-2xl flex items-center justify-center mb-3.5 shadow-sm flex-shrink-0">
                <Globe className="w-5 h-5 text-brand-green" />
              </div>

              <h1 className="text-2xl font-extrabold text-neutral-900 dark:text-white mb-1.5 tracking-tight flex-shrink-0">
                Personalize your space
              </h1>
              <p className="text-[14px] text-neutral-500 dark:text-[#A0A0A0] mb-5 flex-shrink-0">
                Confirm your name and primary currency. You can change these anytime in Settings.
              </p>

              <form onSubmit={handleNext} className="flex-1 flex flex-col min-h-0">
                <div className="space-y-4 flex-1 flex flex-col min-h-0">
                  <div className="flex-shrink-0">
                    <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Alex"
                      value={profileName}
                      onChange={e => setProfileName(e.target.value)}
                      className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="flex items-center justify-between mb-1.5 ml-1">
                      <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300">
                        Country & Currency
                      </label>
                      <span className="text-[12px] font-semibold text-brand-green bg-brand-green/10 px-2.5 py-0.5 rounded-full">
                        {selectedCurrency.symbol} {selectedCurrency.code}
                      </span>
                    </div>

                    <div className="relative mb-2 flex-shrink-0">
                      <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search country or currency..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl pl-10 pr-4 py-2.5 text-[14px] outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                      />
                    </div>

                    <div className="flex-1 overflow-y-auto pr-1 space-y-1.5">
                      {filteredCurrencies.map(opt => {
                        const isSelected = selectedCurrency.code === opt.code && selectedCurrency.country === opt.country;
                        return (
                          <button
                            key={opt.country + opt.code}
                            type="button"
                            onClick={() => {
                              setSelectedCurrency(opt);
                              setCurrency(opt.symbol);
                            }}
                            className={cn(
                              'w-full p-3 rounded-xl border flex items-center justify-between transition-all text-left',
                              isSelected
                                ? 'bg-brand-green border-brand-green text-white shadow-md'
                                : 'bg-white dark:bg-[#0C0C0F] border-neutral-200 dark:border-[#1A1A1E] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#15151A]'
                            )}
                          >
                            <div>
                              <div className="font-semibold text-[14px]">{opt.country}</div>
                              <div className={cn('text-xs font-medium', isSelected ? 'text-white/80' : 'text-neutral-500 dark:text-neutral-400')}>
                                {opt.name} ({opt.code})
                              </div>
                            </div>
                            <div className={cn('text-lg font-bold', isSelected ? 'text-white' : 'text-brand-green')}>
                              {opt.symbol}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="pt-4 pb-2 flex-shrink-0">
                  <button
                    type="submit"
                    disabled={!profileName.trim()}
                    className="w-full bg-brand-green hover:bg-brand-green/90 text-white h-[52px] rounded-xl font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 shadow-md"
                  >
                    Continue
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col h-full min-h-0"
            >
              <div className="w-11 h-11 bg-brand-green/10 border border-brand-green/20 rounded-2xl flex items-center justify-center mb-3.5 shadow-sm flex-shrink-0">
                <Landmark className="w-5 h-5 text-brand-green" />
              </div>

              <h1 className="text-2xl font-extrabold text-neutral-900 dark:text-white mb-1.5 tracking-tight flex-shrink-0">
                Add your first account
              </h1>
              <p className="text-[14px] text-neutral-500 dark:text-[#A0A0A0] mb-5 flex-shrink-0">
                Start with one bank account, cash wallet, or credit card. You can add more later.
              </p>

              <form onSubmit={handleNext} className="flex-1 flex flex-col min-h-0">
                <div className="space-y-4 overflow-y-auto pr-1 pb-4 flex-1">
                  <div>
                    <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                      Account Type
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['BANK', 'CASH', 'CREDIT_CARD'] as const).map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setType(t)}
                          className={cn(
                            'py-3 rounded-xl border text-[13px] font-semibold transition-all',
                            type === t
                              ? 'bg-brand-green border-brand-green text-white shadow-md'
                              : 'bg-white dark:bg-[#0C0C0F] border-neutral-200 dark:border-[#1A1A1E] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#15151A]'
                          )}
                        >
                          {t === 'CREDIT_CARD' ? 'Credit' : t.charAt(0) + t.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                      Account Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={type === 'CASH' ? 'e.g. Cash Wallet' : 'e.g. Chase Bank'}
                      value={bankName}
                      onChange={e => setBankName(e.target.value)}
                      className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                    />
                    {/* Quick Name Presets */}
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {QUICK_ACCOUNT_PRESETS[type].map(preset => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBankName(preset)}
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-[12px] font-semibold border transition-all',
                            bankName === preset
                              ? 'bg-brand-green/10 border-brand-green/30 text-brand-green'
                              : 'bg-neutral-50 dark:bg-[#15151A] border-neutral-200 dark:border-[#1A1A1E] text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  {type !== 'CASH' && (
                    <div>
                      <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                        Last 4 Digits <span className="text-neutral-400 font-normal">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="e.g. 1234"
                        value={accountLast4}
                        onChange={e => setAccountLast4(e.target.value.replace(/\D/g, ''))}
                        className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[13px] font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5 ml-1">
                      {type === 'CREDIT_CARD' ? 'Current Outstanding Balance (Owed)' : 'Starting Balance'}
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 font-semibold text-[15px]">
                        {currency}
                      </span>
                      <input
                        type="number"
                        step="any"
                        placeholder="0.00"
                        value={startingBalance}
                        onChange={e => setStartingBalance(e.target.value)}
                        className="w-full bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl pl-9 pr-4 py-3 text-[15px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                      />
                    </div>
                    {type === 'CREDIT_CARD' && (
                      <p className="text-[11px] text-neutral-400 mt-1.5 ml-1 leading-tight">
                        Enter how much you currently owe on this card. We will automatically treat it as debt.
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 pb-2 flex-shrink-0 flex flex-col gap-2">
                  <button
                    type="submit"
                    disabled={!bankName.trim()}
                    className="w-full bg-brand-green hover:bg-brand-green/90 text-white h-[52px] rounded-xl font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 shadow-md"
                  >
                    Continue
                  </button>
                  <button
                    type="button"
                    onClick={handleSkipAccount}
                    className="w-full h-10 rounded-xl font-medium text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
                  >
                    Skip & use default Cash Wallet
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col h-full min-h-0"
            >
              <div className="w-11 h-11 bg-brand-green/10 border border-brand-green/20 rounded-2xl flex items-center justify-center mb-3.5 shadow-sm flex-shrink-0">
                <CheckCircle2 className="w-5 h-5 text-brand-green" />
              </div>

              <h1 className="text-2xl font-extrabold text-neutral-900 dark:text-white mb-1.5 tracking-tight flex-shrink-0">
                Categories & Tags
              </h1>
              <p className="text-[14px] text-neutral-500 dark:text-[#A0A0A0] mb-4 flex-shrink-0">
                We preloaded essentials for you. Customize now or jump right in—you can edit anytime in Settings.
              </p>

              <div className="flex-1 overflow-y-auto pr-1 space-y-5 pb-4">
                {/* Categories Section */}
                <div>
                  <label className="block text-[13px] font-bold text-neutral-700 dark:text-neutral-300 mb-2">
                    Categories
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {selectedCats.map(cat => (
                      <div
                        key={cat}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-[#0C0C0F] border border-neutral-200 dark:border-[#1A1A1E] text-neutral-800 dark:text-neutral-200 rounded-lg text-[13px] font-semibold shadow-sm"
                      >
                        {cat}
                        <button
                          type="button"
                          onClick={() => setSelectedCats(selectedCats.filter(c => c !== cat))}
                          className="text-neutral-400 hover:text-rose-500 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = newCat.trim();
                      if (trimmed && !selectedCats.includes(trimmed)) {
                        setSelectedCats([...selectedCats, trimmed]);
                        setNewCat('');
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={newCat}
                      onChange={e => setNewCat(e.target.value)}
                      placeholder="Add a category..."
                      className="flex-1 bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-3.5 py-2.5 text-[14px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!newCat.trim()}
                      className="px-4 bg-brand-green text-white rounded-xl hover:bg-brand-green/90 transition-all disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {/* Tags Section */}
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <Tag className="w-3.5 h-3.5 text-brand-green" />
                    <label className="block text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                      Spending Tags
                    </label>
                  </div>
                  <p className="text-[12px] text-neutral-500 dark:text-neutral-400 mb-2">
                    Tag expenses like <span className="font-semibold text-brand-green">#Want</span> vs{' '}
                    <span className="font-semibold text-brand-green">#Need</span> to spot habits.
                  </p>
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {selectedTags.map(tag => (
                      <div
                        key={tag}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-[#0C0C0F] border border-neutral-200 dark:border-[#1A1A1E] text-neutral-800 dark:text-neutral-200 rounded-lg text-[13px] font-semibold shadow-sm"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => setSelectedTags(selectedTags.filter(t => t !== tag))}
                          className="text-neutral-400 hover:text-rose-500 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = newTag.trim();
                      if (trimmed && !selectedTags.includes(trimmed)) {
                        setSelectedTags([...selectedTags, trimmed]);
                        setNewTag('');
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={newTag}
                      onChange={e => setNewTag(e.target.value)}
                      placeholder="Add a tag..."
                      className="flex-1 bg-neutral-50 dark:bg-[#15151A] border border-neutral-200 dark:border-[#1A1A1E] focus:border-brand-green focus:ring-1 focus:ring-brand-green rounded-xl px-3.5 py-2.5 text-[14px] font-medium outline-none transition-all placeholder:text-neutral-400 dark:placeholder-neutral-500 text-neutral-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!newTag.trim()}
                      className="px-4 bg-brand-green text-white rounded-xl hover:bg-brand-green/90 transition-all disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>

              <div className="pt-3 pb-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isSaving}
                  className="w-full bg-brand-green hover:bg-brand-green/90 text-white h-[52px] rounded-xl font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 shadow-md"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Setting up your workspace...
                    </>
                  ) : (
                    'Finish & Go to Dashboard'
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
