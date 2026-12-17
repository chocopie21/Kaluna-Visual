import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

const WORDS = [
  "WEB DEVELOPMENT",
  "UI/UX DESIGN",
  "PHOTOGRAPHY",
  "VIDEOGRAPHY",
  "GRAPHIC IDENTITY",
  "AHMAD NAFI"
];

const Preloader = ({ onComplete }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [isMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [shouldRender] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !sessionStorage.getItem('portfolio_visited');
  });

  useEffect(() => {
    if (!shouldRender) {
      onComplete();
      return;
    }
    sessionStorage.setItem('portfolio_visited', 'true');
  }, [shouldRender, onComplete]);

  useEffect(() => {
    if (!shouldRender) return;

    const duration = isMobile ? 280 : 360;

    if (currentIndex < WORDS.length - 1) {
      const timer = setTimeout(() => {
        setCurrentIndex(prev => prev + 1);
      }, duration);
      return () => clearTimeout(timer);
    } else {
      const finalTimer = setTimeout(() => {
        setIsExiting(true);
        const exitTimer = setTimeout(() => {
          onComplete();
        }, isMobile ? 400 : 700);
        return () => clearTimeout(exitTimer);
      }, 650);
      return () => clearTimeout(finalTimer);
    }
  }, [currentIndex, shouldRender, isMobile, onComplete]);

  useEffect(() => {
    if (!shouldRender) return;
    const limit = isMobile ? 2500 : 4500;
    const failSafeTimer = setTimeout(() => {
      setIsExiting(true);
      const exitTimer = setTimeout(() => {
        onComplete();
      }, isMobile ? 400 : 700);
      return () => clearTimeout(exitTimer);
    }, limit);

    return () => clearTimeout(failSafeTimer);
  }, [onComplete, isMobile, shouldRender]);

  if (!shouldRender) return null;

  return (
    <div 
      className={`preloader-overlay ${isExiting ? 'exit' : ''}`}
      style={isMobile ? { transitionDuration: '0.4s' } : {}}
    >
      <div className="preloader-content" style={{ overflow: 'hidden', height: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            exit={{ y: '-100%', opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            style={{
              fontSize: isMobile ? '1.5rem' : '3.5rem',
              fontWeight: 700,
              fontFamily: 'var(--font-display)',
              letterSpacing: '-0.02em',
              textTransform: 'uppercase',
              color: currentIndex === WORDS.length - 1 ? 'var(--accent-color)' : 'var(--text-primary)',
              lineHeight: 1.1
            }}
          >
            {WORDS[currentIndex]}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Preloader;
