import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Wallet, ShieldCheck, Sparkles, ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '../logic/utils';

const SLIDES = [
  {
    id: 1,
    title: 'Welcome to Expensify',
    description: 'Track your expenses, budgets, and accounts in one clean, effortless place.',
    icon: <Wallet className="w-14 h-14 text-brand-green" />,
  },
  {
    id: 2,
    title: 'Private & Cloud Synced',
    description: 'Your data stays fast and offline-ready on your device while syncing securely to the cloud.',
    icon: <ShieldCheck className="w-14 h-14 text-brand-green" />,
  },
  {
    id: 3,
    title: 'AI Powered Entry',
    description: 'Type or speak naturally to log expenses in seconds—Expensify handles categories and tags for you.',
    icon: <Sparkles className="w-14 h-14 text-brand-green" />,
  },
];

export default function Welcome() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(prev => prev + 1);
    } else {
      navigate('/setup-account');
    }
  };

  const handleBack = () => {
    if (currentSlide > 0) {
      setCurrentSlide(prev => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 bg-white dark:bg-[#060608] flex flex-col items-center justify-between p-6 z-[200] antialiased">
      {/* Top bar with Skip */}
      <div className="w-full max-w-sm flex items-center justify-between pt-2">
        {currentSlide > 0 ? (
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors px-2 py-1 rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        ) : (
          <div />
        )}
        <button
          type="button"
          onClick={() => navigate('/setup-account')}
          className="text-[14px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-brand-green transition-colors px-2 py-1 rounded-lg"
        >
          Skip
        </button>
      </div>

      {/* Slide Content */}
      <div className="flex-1 w-full max-w-sm flex flex-col items-center justify-center relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col items-center text-center w-full"
          >
            <div className="w-28 h-28 mb-7 bg-brand-green/10 dark:bg-brand-green/15 rounded-[36px] flex items-center justify-center shadow-lg shadow-brand-green/10 border border-brand-green/20">
              {SLIDES[currentSlide].icon}
            </div>

            <h1 className="text-3xl font-extrabold text-neutral-900 dark:text-white mb-3 tracking-tight">
              {SLIDES[currentSlide].title}
            </h1>

            <p className="text-[15px] font-medium text-neutral-500 dark:text-[#A0A0A0] leading-relaxed px-3">
              {SLIDES[currentSlide].description}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Controls */}
      <div className="w-full max-w-sm pb-8 pt-4">
        <div className="flex items-center justify-center gap-2 mb-8">
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Go to slide ${idx + 1}`}
              onClick={() => setCurrentSlide(idx)}
              className={cn(
                'h-2 rounded-full transition-all duration-300',
                currentSlide === idx
                  ? 'w-8 bg-brand-green'
                  : 'w-2 bg-neutral-200 dark:bg-[#1E1E24] hover:bg-brand-green/40'
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleNext}
          className="w-full bg-brand-green hover:bg-brand-green/90 text-white h-[54px] rounded-2xl font-bold text-[15px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-lg shadow-brand-green/20"
        >
          {currentSlide === SLIDES.length - 1 ? 'Set Up My Account' : 'Next'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
