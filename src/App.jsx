import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { flushSync } from 'react-dom';
import { AlertTriangle, ArrowUpRight, Menu, X, Sun, Moon, Pause, Play } from 'lucide-react';
import PortfolioGrid from './components/PortfolioGrid';
import Preloader from './components/Preloader';
import ScrollVelocity from './components/ScrollVelocity';
import ErrorBoundary from './components/ErrorBoundary';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, AnimatePresence } from 'motion/react';

import WhatsAppButton from './components/WhatsAppButton';
import ChatBotButton from './components/ChatBotButton';

const AdminPanel = lazy(() => import('./components/AdminPanel'));
const Lanyard = lazy(() => import('./components/Lanyard'));

gsap.registerPlugin(ScrollTrigger);

const FigmaIcon = () => (
  <svg width="20" height="30" viewBox="0 0 24 36" fill="none" aria-hidden="true">
    <path d="M6 12C9.31371 12 12 9.31371 12 6C12 2.68629 9.31371 0 6 0C2.68629 0 0 2.68629 0 6C0 9.31371 2.68629 12 6 12Z" fill="#F24E1E"/>
    <path d="M18 12C21.3137 12 24 9.31371 24 6C24 2.68629 21.3137 0 18 0C14.6863 0 12 2.68629 12 6C12 9.31371 14.6863 12 18 12Z" fill="#FF7262"/>
    <path d="M6 24C9.31371 24 12 21.3137 12 18C12 14.6863 9.31371 12 6 12C2.68629 12 0 14.6863 0 18C0 21.3137 2.68629 24 6 24Z" fill="#A259FF"/>
    <path d="M18 24C21.3137 24 24 21.3137 24 18C24 14.6863 21.3137 12 18 12C14.6863 12 12 14.6863 12 18C12 21.3137 14.6863 24 18 24Z" fill="#1ABCFE"/>
    <path d="M6 36C9.31371 36 12 33.3137 12 30V24H6C2.68629 24 0 26.6863 0 30C0 33.3137 2.68629 36 6 36Z" fill="#0ACF83"/>
  </svg>
);

const PhotoshopIcon = () => (
  <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="6" fill="#001833"/>
    <text x="6.5" y="24" fill="#00C8FF" fontFamily="system-ui, sans-serif" fontSize="16" fontWeight="900">Ps</text>
  </svg>
);

const PremiereIcon = () => (
  <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="6" fill="#17002B"/>
    <text x="6.5" y="24" fill="#EA77FF" fontFamily="system-ui, sans-serif" fontSize="16" fontWeight="900">Pr</text>
  </svg>
);

const LightroomIcon = () => (
  <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="6" fill="#001C25"/>
    <text x="6.5" y="24" fill="#31A8FF" fontFamily="system-ui, sans-serif" fontSize="16" fontWeight="900">Lr</text>
  </svg>
);

const CanvaIcon = () => (
  <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="18" fill="url(#canvaGrad)"/>
    <path d="M22.5 24C20.5 25.5 17.5 25.5 15.5 24C13 21.5 13 16.5 15.5 14C17.5 12.5 20.5 12.5 22.5 14L24.5 12C21.5 9.5 16.5 9.5 13.5 12C10 15.5 10 21.5 13.5 25C16.5 27.5 21.5 27.5 24.5 25L22.5 24Z" fill="#f7f5f0" />
    <defs>
      <linearGradient id="canvaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00C4CC" />
        <stop offset="100%" stopColor="#7D2AE8" />
      </linearGradient>
    </defs>
  </svg>
);

const LANYARD_POSITION = [0, 0, 17];
const LANYARD_GRAVITY = [0, -40, 0];

const toolsMarquee = [
  { node: <FigmaIcon />, title: 'Figma' },
  { node: <PhotoshopIcon />, title: 'Adobe Photoshop' },
  { node: <PremiereIcon />, title: 'Adobe Premiere Pro' },
  { node: <LightroomIcon />, title: 'Adobe Lightroom' },
  { node: <CanvaIcon />, title: 'Canva' }
];

const normalizeAssetPath = (pathOrObj) => {
  if (!pathOrObj) return pathOrObj;
  if (typeof pathOrObj === 'string') {
    return pathOrObj.startsWith('/uploads/') ? pathOrObj.substring(1) : pathOrObj;
  }
  if (typeof pathOrObj === 'object' && pathOrObj.url) {
    return {
      ...pathOrObj,
      url: pathOrObj.url.startsWith('/uploads/') ? pathOrObj.url.substring(1) : pathOrObj.url
    };
  }
  return pathOrObj;
};

const normalizeProjects = (list = []) =>
  list.map((proj) => ({
    ...proj,
    mediaUrl: normalizeAssetPath(proj.mediaUrl),
    gallery: Array.isArray(proj.gallery) ? proj.gallery.map(normalizeAssetPath) : []
  }));

const TRANSLATIONS = {
  id: {
    nav: {
      work: "Karya",
      services: "Layanan",
      about: "Tentang",
      contact: "Kontak"
    },
    hero: {
      availability: "Tersedia untuk Proyek Baru",
      role: "Web Development, UI/UX & Produksi Visual",
      summary: "Kami merancang pengalaman digital interaktif, sistem desain antarmuka, serta dokumentasi fotografi & sinematografi yang tajam, modern, dan berdampak.",
      ctaWork: "Eksplorasi Karya",
      ctaContact: "Mulai Diskusi",
      lanyardHint: "Tarik Kartu 3D Interaktif",
      disciplines: [
        "Web Development",
        "UI/UX Design",
        "Commercial Photography",
        "Video Production"
      ]
    },
    manifesto: {
      eyebrow: "Profil Studio",
      statement: "MENGGABUNGKAN REKAYASA WEBSITE INTERAKTIF, KETAJAMAN UI/UX, DAN ESTETIKA VISUAL SINEMATIK UNTUK MEMBANGUN IDENTITAS DIGITAL YANG HIDUP DAN MUDAH DIINGAT."
    },
    portfolio: {
      eyebrow: "Arsip Karya",
      title: "Karya Pilihan",
      lead: "Jelajahi live website preview interaktif, rancangan antarmuka produk, fotografi event, hingga produksi film.",
      categories: {
        all: "Semua",
        photography: "Fotografi",
        videography: "Videografi",
        design: "Desain Grafis",
        uiux: "UI/UX Design",
        web: "Website",
        random: "Random Pict"
      }
    },
    services: {
      eyebrow: "Kapabilitas",
      title: "Disiplin & Proses",
      lead: "Empat pilar eksekusi dari perumusan konsep, desain interaktif, hingga produksi visual siap tayang.",
      exploreLabel: "Lihat Karya Terkait",
      items: [
        {
          filterCategory: "web",
          title: "Web Development & UI/UX",
          desc: "Membangun website responsif berkinerja tinggi, sistem desain terukur, dan prototipe interaktif yang intuitif di setiap layar."
        },
        {
          filterCategory: "photography",
          title: "Fotografi Kreatif",
          desc: "Dokumentasi wisuda, panggung konser, liputan event, dan potret editorial dengan komposisi serta color grading berkarakter."
        },
        {
          filterCategory: "videography",
          title: "Videografi & Motion",
          desc: "Produksi film profil, iklan komersial, reels vertikal, hingga pengambilan gambar drone aerial beresolusi tinggi."
        },
        {
          filterCategory: "design",
          title: "Identitas & Desain Grafis",
          desc: "Perancangan identitas visual brand, sistem konten media sosial, serta materi kampanye publikasi cetak dan digital."
        }
      ]
    },
    timeline: {
      eyebrow: "Rekam Jejak",
      title: "Tentang & Perjalanan",
      bio: "Saya Ahmad Nafi, mahasiswa S1 Terapan Digital Creative Multimedia di Telkom University sekaligus Co-Founder Kaluna Visual. Setiap proyek dikerjakan dengan keseimbangan antara presisi teknis dan rasa artistik.",
      education: "Pendidikan",
      experience: "Pengalaman",
      eduItems: [
        {
          period: "2024 — Sekarang",
          title: "Telkom University",
          subtitle: "S1 Terapan Digital Creative Multimedia",
          desc: "Mendalami pengembangan aplikasi web modern, desain UI/UX, produksi konten multimedia, dan aset kreatif interaktif."
        },
        {
          period: "2021 — 2024",
          title: "SMAN 6 Karawang",
          subtitle: "Sekolah Menengah Atas",
          desc: "Mengembangkan fondasi fotografi, videografi, editing, dan desain grafis melalui proyek independen serta organisasi."
        },
        {
          period: "2018 — 2021",
          title: "SMPN 5 Karawang",
          subtitle: "Sekolah Menengah Pertama",
          desc: "Memulai eksplorasi awal di bidang fotografi, tata cahaya, dan penceritaan visual."
        }
      ],
      expItems: [
        {
          period: "2023 — Sekarang",
          title: "Kaluna Visual",
          subtitle: "Co-Founder & Visual Creator",
          desc: "Memimpin produksi dokumentasi wisuda, liputan event berskala besar, video profil institusi, dan arahan visual kreatif."
        },
        {
          period: "2024 — Sekarang",
          title: "Web, Graphic & UI/UX Designer",
          subtitle: "Freelance & Digital Studio",
          desc: "Merancang dan mengembangkan website bisnis, landing page interaktif, prototipe aplikasi, serta identitas brand."
        }
      ]
    },
    contact: {
      eyebrow: "Kolaborasi",
      badge: "Terbuka untuk Proyek & Kolaborasi",
      title: "Mari Wujudkan Proyek Anda",
      lead: "Siap membangun website interaktif baru, merancang antarmuka produk, atau menjadwalkan sesi produksi visual? Hubungi langsung melalui email atau WhatsApp.",
      waBtn: "Diskusi via WhatsApp"
    },
    footer: {
      tagline: "Studio kreatif independen untuk web interaktif, desain antarmuka, dan produksi visual.",
      privacy: "Kebijakan Privasi",
      terms: "Ketentuan Layanan"
    }
  },
  en: {
    nav: {
      work: "Works",
      services: "Services",
      about: "About",
      contact: "Contact"
    },
    hero: {
      availability: "Available for Selected Projects",
      role: "Web Development, UI/UX & Visual Production",
      summary: "Crafting interactive web experiences, digital product interfaces, and cinematic visual productions built for clarity and lasting impact.",
      ctaWork: "Explore Works",
      ctaContact: "Start a Project",
      lanyardHint: "Drag Interactive 3D Pass",
      disciplines: [
        "Web Development",
        "UI/UX Design",
        "Commercial Photography",
        "Video Production"
      ]
    },
    manifesto: {
      eyebrow: "Studio Profile",
      statement: "UNITING INTERACTIVE WEB ENGINEERING, SHARP UI/UX ARCHITECTURE, AND CINEMATIC VISUAL DIRECTION TO SHAPE MEMORABLE DIGITAL BRANDS."
    },
    portfolio: {
      eyebrow: "Selected Archive",
      title: "Selected Works",
      lead: "Explore interactive live website previews, product interface studies, event photography, and film productions.",
      categories: {
        all: "All",
        photography: "Photography",
        videography: "Videography",
        design: "Graphic Design",
        uiux: "UI/UX Design",
        web: "Website",
        random: "Random Pict"
      }
    },
    services: {
      eyebrow: "Capabilities",
      title: "Disciplines & Craft",
      lead: "Four core pillars spanning concept architecture, interactive frontend build, and visual production.",
      exploreLabel: "Explore Related Works",
      items: [
        {
          filterCategory: "web",
          title: "Web Development & UI/UX",
          desc: "Engineering responsive, fast-loading websites, scalable design systems, and intuitive product interfaces."
        },
        {
          filterCategory: "photography",
          title: "Creative Photography",
          desc: "Graduation sessions, live concert stages, corporate events, and editorial portraits with refined lighting."
        },
        {
          filterCategory: "videography",
          title: "Videography & Motion",
          desc: "Brand films, commercial spots, vertical social reels, and high-resolution aerial drone cinematography."
        },
        {
          filterCategory: "design",
          title: "Brand & Graphic Identity",
          desc: "Visual identity systems, cohesive social campaign layouts, and high-impact print or digital key visuals."
        }
      ]
    },
    timeline: {
      eyebrow: "Chronology",
      title: "Background & Experience",
      bio: "I am Ahmad Nafi, a Digital Creative Multimedia undergraduate at Telkom University and Co-Founder of Kaluna Visual, pairing technical frontend craft with visual direction.",
      education: "Education",
      experience: "Experience",
      eduItems: [
        {
          period: "2024 — Present",
          title: "Telkom University",
          subtitle: "B.App.Sc in Digital Creative Multimedia",
          desc: "Focusing on modern web engineering, UI/UX systems, multimedia production, and interactive digital experiences."
        },
        {
          period: "2021 — 2024",
          title: "SMAN 6 Karawang",
          subtitle: "Senior High School",
          desc: "Developed strong foundations in photography, video editing, and visual design across independent creative projects."
        },
        {
          period: "2018 — 2021",
          title: "SMPN 5 Karawang",
          subtitle: "Junior High School",
          desc: "Started early exploration into camera work, composition, and visual storytelling."
        }
      ],
      expItems: [
        {
          period: "2023 — Present",
          title: "Kaluna Visual",
          subtitle: "Co-Founder & Visual Creator",
          desc: "Directing graduation documentation, live event coverage, profile films, and creative visual campaigns."
        },
        {
          period: "2024 — Present",
          title: "Web, Graphic & UI/UX Designer",
          subtitle: "Freelance & Digital Studio",
          desc: "Delivering bespoke production websites, interactive prototypes, and cohesive visual brand identities."
        }
      ]
    },
    contact: {
      eyebrow: "Get in Touch",
      badge: "Open for Commissions & Collaborations",
      title: "Let's Build Together",
      lead: "Need a live interactive website, digital interface design, or visual event production? Reach out directly via email or WhatsApp.",
      waBtn: "Chat on WhatsApp"
    },
    footer: {
      tagline: "Independent creative studio for interactive web, interface systems, and visual production.",
      privacy: "Privacy Policy",
      terms: "Terms of Service"
    }
  }
};

function App() {
  const [projects, setProjects] = useState([]);
  const [mountError, setMountError] = useState(null);
  const viewTrackedRef = useRef(false);
  const lenisRef = useRef(null);
  const toastSeqRef = useRef(0);
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'id');

  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.id;

  const trackPageView = async () => {
    if (viewTrackedRef.current) return;
    viewTrackedRef.current = true;

    try {
      let data = {};
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('./api/analytics');
          if (res.ok) {
            data = await res.json();
          }
        } catch {
          // Fallback to localStorage
        }
      }

      if (!data || Object.keys(data).length === 0) {
        try {
          data = JSON.parse(localStorage.getItem('portfolio_analytics') || '{}');
        } catch {
          data = {};
        }
      }

      if (!data || typeof data !== 'object' || data.version !== 2) {
        data = {};
      }
      data.version = 2;
      data.totalViews = (data.totalViews || 0) + 1;
      if (typeof data.totalClicks !== 'number') data.totalClicks = 0;

      const todayIdx = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
      if (!Array.isArray(data.dailyViews) || data.dailyViews.length !== 7) {
        data.dailyViews = [0, 0, 0, 0, 0, 0, 0];
      }
      data.dailyViews[todayIdx] = (data.dailyViews[todayIdx] || 0) + 1;

      const isMobileDevice = window.innerWidth < 768;
      const deviceCounts = {
        desktop: data.deviceCounts?.desktop || 0,
        mobile: data.deviceCounts?.mobile || 0
      };
      if (isMobileDevice) deviceCounts.mobile += 1;
      else deviceCounts.desktop += 1;
      data.deviceCounts = deviceCounts;

      const totalDevice = deviceCounts.desktop + deviceCounts.mobile;
      data.deviceShare = totalDevice > 0
        ? {
            desktop: Math.round((deviceCounts.desktop / totalDevice) * 100),
            mobile: 100 - Math.round((deviceCounts.desktop / totalDevice) * 100)
          }
        : { desktop: 0, mobile: 0 };

      let source = 'direct';
      const referrer = document.referrer.toLowerCase();
      if (referrer) {
        if (referrer.includes('google') || referrer.includes('bing') || referrer.includes('yahoo') || referrer.includes('duckduckgo') || referrer.includes('yandex') || referrer.includes('search')) {
          source = 'search';
        } else if (referrer.includes('facebook') || referrer.includes('instagram') || referrer.includes('twitter') || referrer.includes('t.co') || referrer.includes('linkedin') || referrer.includes('pinterest') || referrer.includes('tiktok') || referrer.includes('behance')) {
          source = 'social';
        }
      }

      const sourceCounts = {
        direct: data.sourceCounts?.direct || 0,
        social: data.sourceCounts?.social || 0,
        search: data.sourceCounts?.search || 0
      };
      sourceCounts[source] += 1;
      data.sourceCounts = sourceCounts;

      const totalSource = sourceCounts.direct + sourceCounts.social + sourceCounts.search;
      if (totalSource > 0) {
        const directPct = Math.round((sourceCounts.direct / totalSource) * 100);
        const socialPct = Math.round((sourceCounts.social / totalSource) * 100);
        data.sourceShare = {
          direct: directPct,
          social: socialPct,
          search: Math.max(0, 100 - directPct - socialPct)
        };
      } else {
        data.sourceShare = { direct: 0, social: 0, search: 0 };
      }

      if (!data.projectClicks || typeof data.projectClicks !== 'object') {
        data.projectClicks = {};
      }
      if (!data.categoryViews || typeof data.categoryViews !== 'object') {
        data.categoryViews = {};
      }

      localStorage.setItem('portfolio_analytics', JSON.stringify(data));
      if (import.meta.env.DEV) {
        try {
          await fetch('./api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
          });
        } catch {
          // Non-blocking in dev
        }
      }
    } catch {
      // Analytics non-blocking
    }
  };

  const trackProjectClick = useCallback(async (projectId) => {
    try {
      let data = {};
      try {
        data = JSON.parse(localStorage.getItem('portfolio_analytics') || '{}');
      } catch {
        data = {};
      }

      if (import.meta.env.DEV) {
        try {
          const res = await fetch('./api/analytics');
          if (res.ok) {
            const serverData = await res.json();
            if (serverData && Object.keys(serverData).length > 0) data = serverData;
          }
        } catch {
          // Fallback to localStorage
        }
      }

      if (!data || typeof data !== 'object' || data.version !== 2) {
        data = { version: 2 };
      }

      if (!data.projectClicks) data.projectClicks = {};
      data.projectClicks[projectId] = (data.projectClicks[projectId] || 0) + 1;
      data.totalClicks = (data.totalClicks || 0) + 1;

      const proj = projects.find(p => p.id === projectId);
      if (proj && proj.category) {
        if (!data.categoryViews) data.categoryViews = {};
        data.categoryViews[proj.category] = (data.categoryViews[proj.category] || 0) + 1;
      }

      localStorage.setItem('portfolio_analytics', JSON.stringify(data));
      if (import.meta.env.DEV) {
        try {
          await fetch('./api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
          });
        } catch {
          // Non-blocking in dev
        }
      }
    } catch {
      // Analytics non-blocking
    }
  }, [projects]);

  const [activeCategory, setActiveCategory] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [hasOpenedAdmin, setHasOpenedAdmin] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [isLoading, setIsLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1024);
  const [lanyardReady, setLanyardReady] = useState(false);
  const lanyardWrapperRef = useRef(null);
  const [isLanyardIntersecting, setIsLanyardIntersecting] = useState(true);
  const [isMarqueePaused, setIsMarqueePaused] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const checkViewport = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Initialize Global Lenis Smooth Scroll synchronized with GSAP ScrollTrigger
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (val) => Math.min(1, 1.001 - Math.pow(2, -10 * val)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.5,
      infinite: false,
    });

    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const updateTicker = (time) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateTicker);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause global Lenis & lock root scroll cleanly whenever Preloader, Modal, or Admin Drawer is open
  useEffect(() => {
    const shouldLock = isLoading || isAdminOpen || isProjectModalOpen;
    if (shouldLock) {
      lenisRef.current?.stop();
      document.documentElement.classList.add('lenis-stopped');
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.classList.remove('lenis-stopped');
      document.body.style.overflow = '';
      lenisRef.current?.start();
    }
    return () => {
      document.documentElement.classList.remove('lenis-stopped');
      document.body.style.overflow = '';
    };
  }, [isLoading, isAdminOpen, isProjectModalOpen]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-mode', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (isLoading || isMobile) return;

    const loadLanyard = () => {
      if ('requestIdleCallback' in window) {
        requestIdleCallback(() => setLanyardReady(true), { timeout: 2200 });
      } else {
        setTimeout(() => setLanyardReady(true), 1200);
      }
    };

    const timer = setTimeout(loadLanyard, 350);
    return () => clearTimeout(timer);
  }, [isLoading, isMobile]);

  useEffect(() => {
    if (isMobile || !lanyardReady) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsLanyardIntersecting(entry.isIntersecting);
      },
      { root: null, rootMargin: '1600px', threshold: 0 }
    );

    const currentWrapper = lanyardWrapperRef.current;
    if (currentWrapper) {
      observer.observe(currentWrapper);
    }

    return () => {
      if (currentWrapper) {
        observer.unobserve(currentWrapper);
      }
    };
  }, [isMobile, lanyardReady]);

  const toggleTheme = (e) => {
    const newTheme = theme === 'light' ? 'dark' : 'light';

    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTheme(newTheme);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || (rect.left + rect.width / 2);
    const y = e.clientY || (rect.top + rect.height / 2);

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        setTheme(newTheme);
      });
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: 550,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)'
        }
      );
    });
  };

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        let serverProjects = [];
        try {
          const res = await fetch('./data.json');
          if (res.ok) {
            const parsed = await res.json();
            if (Array.isArray(parsed)) serverProjects = parsed;
          }
        } catch (err) {
          console.warn('Failed to fetch data.json, using local storage fallback', err);
        }

        let localProjects = [];
        try {
          localProjects = JSON.parse(localStorage.getItem('local_portfolio_projects') || '[]');
          if (!Array.isArray(localProjects)) localProjects = [];
        } catch {
          localProjects = [];
        }

        let deletedIds = [];
        try {
          deletedIds = JSON.parse(localStorage.getItem('local_deleted_project_ids') || '[]');
          if (!Array.isArray(deletedIds)) deletedIds = [];
        } catch {
          deletedIds = [];
        }

        const deletedSet = new Set(deletedIds);
        const activeServer = serverProjects.filter(sp => sp && sp.id && !deletedSet.has(sp.id));

        let combined = [];
        if (activeServer.length > 0) {
          const localById = new Map(localProjects.filter(lp => lp && lp.id).map(lp => [lp.id, lp]));
          const serverIds = new Set(activeServer.map(sp => sp.id));
          const unsyncedOfflineOnly = localProjects.filter(lp => lp && lp.id && !serverIds.has(lp.id));
          const mergedServer = activeServer.map(sp => localById.get(sp.id) || sp);
          combined = [...unsyncedOfflineOnly, ...mergedServer];
        } else {
          combined = localProjects.filter(lp => lp && lp.id && !deletedSet.has(lp.id));
        }

        const normalized = normalizeProjects(combined);
        setProjects(normalized);
        await trackPageView();
      } catch (err) {
        console.error('CRITICAL ERROR IN MOUNT:', err);
        setMountError(err.message + '\nStack:\n' + err.stack);
      }
    };

    fetchProjects();
  }, []);

  // Fluid GSAP + ScrollTrigger choreography (manifesto word scrub, staggered modules, parallax masthead)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const ctx = gsap.context(() => {
      // Subtle scroll-linked horizontal drift on outer masthead wrapper (isolated from Motion h1 transform)
      gsap.to('.hero-wordmark-drift', {
        xPercent: -2.5,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.7,
        },
      });

      // Progressive word-by-word illumination on the Studio Manifesto
      const manifestoWords = gsap.utils.toArray('.manifesto-word');
      if (manifestoWords.length > 0) {
        gsap.fromTo(
          manifestoWords,
          { opacity: 0.38 },
          {
            opacity: 1,
            stagger: 0.04,
            ease: 'none',
            scrollTrigger: {
              trigger: '.manifesto-section',
              start: 'top 92%',
              end: 'top 42%',
              scrub: 0.4,
            },
          }
        );
      }

      // Smooth architectural entrance for section headers
      gsap.utils.toArray('.section-header').forEach((header) => {
        gsap.from(header, {
          scrollTrigger: {
            trigger: header,
            start: 'top 88%',
            once: true,
          },
          y: 26,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
        });
      });

      // Stair-stepped fluid entrance on Service cards
      const serviceCells = document.querySelectorAll('.service-step-card');
      if (serviceCells.length > 0) {
        gsap.from(serviceCells, {
          scrollTrigger: {
            trigger: '.services-step-grid',
            start: 'top 85%',
            once: true,
          },
          y: 34,
          opacity: 0,
          duration: 0.75,
          stagger: 0.1,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
        });
      }

      // Smooth horizontal reveal on Timeline rows
      const timelineRows = document.querySelectorAll('.timeline-editorial-row');
      if (timelineRows.length > 0) {
        gsap.from(timelineRows, {
          scrollTrigger: {
            trigger: '.timeline-columns',
            start: 'top 85%',
            once: true,
          },
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
        });
      }
    });

    const refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120);

    return () => {
      clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, [projects, activeCategory, viewMode, lang]);

  const addToast = useCallback((message, type = 'success') => {
    const id = ++toastSeqRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toastItem) => toastItem.id !== id));
    }, 3500);
  }, []);

  const scrollToSection = useCallback((id) => {
    setMobileMenuOpen(false);
    if (id === 'top') {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { duration: 1.1 });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    const element = document.getElementById(id);
    if (element) {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(element, { offset: -72, duration: 1.15 });
      } else {
        const offset = 72;
        const top = element.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    }
  }, []);

  const handleServiceSelect = (filterCategory) => {
    if (filterCategory) {
      setActiveCategory(filterCategory);
      setViewMode('grid');
    }
    scrollToSection('work');
  };

  const handleSpotlightMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  const manifestoWords = t.manifesto.statement.split(' ');

  return (
    <div className="app-wrapper">
      {mountError && (
        <div className="mount-error-banner" role="alert">
          <div className="container mount-error-inner">
            <div className="mount-error-header">
              <span className="mount-error-title">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>Critical Error during Page Load</span>
              </span>
              <button
                type="button"
                className="mount-error-close"
                onClick={() => setMountError(null)}
              >
                Tutup
              </button>
            </div>
            <div className="mount-error-body">{mountError}</div>
          </div>
        </div>
      )}

      {/* Architectural Glass-Obsidian Navbar */}
      <nav className="navbar" aria-label={lang === 'id' ? 'Navigasi Utama' : 'Primary Navigation'}>
        <div className="container navbar-inner">
          <a
            href="#about"
            className="logo"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('top');
            }}
          >
            AHMAD NAFI<span className="logo-reg" aria-hidden="true">®</span>
          </a>

          <div className="nav-links">
            <a
              href="#work"
              className="nav-link"
              onClick={(e) => { e.preventDefault(); scrollToSection('work'); }}
            >
              <span className="nav-dot" aria-hidden="true" />
              <span>{t.nav.work}</span>
            </a>
            <a
              href="#services"
              className="nav-link"
              onClick={(e) => { e.preventDefault(); scrollToSection('services'); }}
            >
              <span className="nav-dot" aria-hidden="true" />
              <span>{t.nav.services}</span>
            </a>
            <a
              id="nav-link-about"
              href="#timeline"
              className="nav-link"
              onClick={(e) => { e.preventDefault(); scrollToSection('timeline'); }}
            >
              <span className="nav-dot" aria-hidden="true" />
              <span>{t.nav.about}</span>
            </a>
          </div>

          <div className="nav-actions">
            <a
              id="nav-link-contact"
              href="#contact"
              className="nav-link-cta"
              onClick={(e) => { e.preventDefault(); scrollToSection('contact'); }}
            >
              <span className="cta-live-dot" aria-hidden="true" />
              <span>{t.nav.contact}</span>
            </a>

            <button
              type="button"
              className="btn-icon language-toggle"
              onClick={() => setLang(lang === 'id' ? 'en' : 'id')}
              title={lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              aria-label={lang === 'id' ? 'Ganti bahasa ke Inggris' : 'Switch language to Indonesian'}
            >
              {lang === 'id' ? 'EN' : 'ID'}
            </button>

            <button
              type="button"
              className="btn-icon theme-toggle"
              onClick={toggleTheme}
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
            >
              {theme === 'light' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
            </button>

            <button
              type="button"
              className="btn-icon mobile-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Tutup Menu' : 'Buka Menu Navigasi'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              className="mobile-menu-panel"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <a href="#work" className="mobile-menu-link" onClick={(e) => { e.preventDefault(); scrollToSection('work'); }}>{t.nav.work}</a>
              <a href="#services" className="mobile-menu-link" onClick={(e) => { e.preventDefault(); scrollToSection('services'); }}>{t.nav.services}</a>
              <a href="#timeline" className="mobile-menu-link" onClick={(e) => { e.preventDefault(); scrollToSection('timeline'); }}>{t.nav.about}</a>
              <a href="#contact" className="mobile-menu-link mobile-menu-link-cta" onClick={(e) => { e.preventDefault(); scrollToSection('contact'); }}>{t.nav.contact}</a>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <main id="main">
        {/* Section 1: Atmospheric Crimson-Obsidian Modern Brutalist Hero */}
        <section className="hero" id="about">
          <div className="hero-crimson-backdrop" aria-hidden="true" />
          <div className="hero-grid-lines" aria-hidden="true" />
          <div className="hero-ambient-orb" aria-hidden="true" />

          <div className="hero-lanyard-alignment-container">
            <div className="container hero-lanyard-inner">
              <div ref={lanyardWrapperRef} className="hero-lanyard-wrapper">
                {!isMobile && lanyardReady && isLanyardIntersecting && (
                  <ErrorBoundary fallback={null}>
                    <Suspense fallback={null}>
                      <Lanyard
                        position={LANYARD_POSITION}
                        gravity={LANYARD_GRAVITY}
                        frontImage="./foto-depna.png"
                        backImage="./foto-belakang.png"
                        imageFit="cover"
                        lanyardWidth={1.1}
                      />
                    </Suspense>
                  </ErrorBoundary>
                )}
              </div>
            </div>
          </div>

          <div className="container hero-layout">
            <div className="hero-top-grid">
              <motion.div
                className="hero-intro-block"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="hero-status-row">
                  <div className="hero-status-pill">
                    <span className="hero-status-dot" aria-hidden="true" />
                    <span>{t.hero.availability}</span>
                  </div>
                  <span className="hero-lanyard-tag num">{t.hero.lanyardHint}</span>
                </div>

                <p className="hero-role-lead">{t.hero.role}</p>
                <p className="hero-summary-copy">{t.hero.summary}</p>

                <div className="hero-actions">
                  <button
                    type="button"
                    className="btn btn-hero-primary"
                    onClick={() => scrollToSection('work')}
                  >
                    <span>{t.hero.ctaWork}</span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </button>
                  <a
                    href="#contact"
                    className="btn btn-hero-ghost"
                    onClick={(e) => { e.preventDefault(); scrollToSection('contact'); }}
                  >
                    <span>{t.hero.ctaContact}</span>
                  </a>
                </div>
              </motion.div>

              <div className="hero-lanyard-stage-spacer" aria-hidden="true" />
            </div>

            <div className="hero-bottom-lockup">
              <div className="hero-bottom-meta-row">
                <motion.ul
                  className="hero-disciplines-bar"
                  aria-label={lang === 'id' ? 'Bidang Keahlian' : 'Core Disciplines'}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                >
                  {t.hero.disciplines.map((item, idx) => (
                    <li key={idx} className="hero-discipline-chip">
                      <span className="hero-discipline-index num">0{idx + 1}</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </motion.ul>
                <div className="hero-studio-meta num" aria-hidden="true">
                  <span>KALUNA VISUAL // IDN</span>
                </div>
              </div>

              <div className="hero-wordmark-mask">
                <div className="hero-wordmark-drift">
                  <motion.h1
                    className="hero-brand-wordmark"
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{ duration: 0.85, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                  >
                    AHMAD NAFI<span className="wordmark-reg" aria-hidden="true">®</span>
                  </motion.h1>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1B: Editorial Manifesto Statement + Fluid Tools Marquee */}
        <section className="manifesto-section" aria-label={t.manifesto.eyebrow}>
          <div className="container manifesto-grid">
            <div className="manifesto-eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              <span>{t.manifesto.eyebrow}</span>
            </div>
            <p className="manifesto-statement">
              {manifestoWords.map((word, idx) => (
                <span key={idx} className="manifesto-word">
                  {word}{' '}
                </span>
              ))}
            </p>
          </div>

          <div className="logo-marquee-section">
            <div className="container marquee-control-bar">
              <span className="marquee-caption num">
                {lang === 'id' ? 'EKOSISTEM & PERANGKAT PRODUKSI' : 'CREATIVE & PRODUCTION STACK'}
              </span>
              <button
                type="button"
                className="marquee-pause-btn"
                onClick={() => setIsMarqueePaused(prev => !prev)}
                aria-pressed={isMarqueePaused}
              >
                {isMarqueePaused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
                <span>{isMarqueePaused ? (lang === 'id' ? 'Putar' : 'Play') : (lang === 'id' ? 'Jeda' : 'Pause')}</span>
              </button>
            </div>

            <div
              className={`marquee-track-shell ${isMarqueePaused ? 'is-paused' : ''}`}
              onMouseEnter={() => setIsMarqueePaused(true)}
              onMouseLeave={() => setIsMarqueePaused(false)}
              onFocusCapture={() => setIsMarqueePaused(true)}
              onBlurCapture={() => setIsMarqueePaused(false)}
            >
              {isMarqueePaused ? (
                <div className="container marquee-static-row">
                  {toolsMarquee.map((tool, idx) => (
                    <div key={idx} className="scroll-logo-node marquee-static-item">
                      {tool.node}
                      <span>{tool.title}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <ScrollVelocity
                  texts={[
                    <div key="row-1" className="marquee-inline-row">
                      {toolsMarquee.map((tool, idx) => (
                        <div key={idx} className="scroll-logo-node marquee-brand-pill">
                          {tool.node}
                          <span className="marquee-brand-name">{tool.title}</span>
                        </div>
                      ))}
                    </div>
                  ]}
                  velocity={38}
                  numCopies={6}
                  damping={50}
                  stiffness={220}
                />
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Selected Works & Interactive Web Preview */}
        <section id="work" className="portfolio-section">
          <div className="container">
            <div className="section-header section-header-split">
              <div className="section-title-stack">
                <div className="section-eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  <span>{t.portfolio.eyebrow}</span>
                </div>
                <h2 className="section-title">{t.portfolio.title}</h2>
              </div>
              <p className="section-lead">{t.portfolio.lead}</p>
            </div>

            <PortfolioGrid
              projects={projects}
              activeCategory={activeCategory}
              setActiveCategory={setActiveCategory}
              viewMode={viewMode}
              setViewMode={setViewMode}
              addToast={addToast}
              onTrackProjectClick={trackProjectClick}
              onModalStateChange={setIsProjectModalOpen}
              lang={lang}
            />
          </div>
        </section>

        {/* Section 3: Stair-Stepped Architectural Services Matrix */}
        <section id="services" className="services-section">
          <div className="container">
            <div className="section-header section-header-split">
              <div className="section-title-stack">
                <div className="section-eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  <span>{t.services.eyebrow}</span>
                </div>
                <h2 className="section-title">{t.services.title}</h2>
              </div>
              <p className="section-lead">{t.services.lead}</p>
            </div>

            <ol className="services-step-grid">
              {t.services.items.map((service, idx) => (
                <li
                  key={idx}
                  className={`service-step-card step-col-${idx + 1}`}
                  onMouseMove={handleSpotlightMove}
                >
                  <div className="service-card-top">
                    <span className="service-index-box num">{String(idx + 1).padStart(2, '0')}</span>
                    <button
                      type="button"
                      className="service-explore-btn"
                      onClick={() => handleServiceSelect(service.filterCategory)}
                    >
                      <span>{t.services.exploreLabel}</span>
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="service-card-body">
                    <h3 className="service-card-title">{service.title}</h3>
                    <p className="service-card-description">{service.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Section 4: Background & Experience (Sticky Bio + Fluid Editorial Rows) */}
        <section id="timeline" className="timeline-section">
          <div className="container">
            <div className="section-header section-header-split">
              <div className="section-title-stack">
                <div className="section-eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  <span>{t.timeline.eyebrow}</span>
                </div>
                <h2 className="section-title">{t.timeline.title}</h2>
              </div>
              <p className="section-lead">{t.timeline.bio}</p>
            </div>

            <div className="timeline-columns">
              <div className="timeline-col timeline-col-aside">
                <h3 className="timeline-col-title">
                  <span>{t.timeline.experience}</span>
                  <span className="timeline-col-tag num">01 — EXP</span>
                </h3>
                <div className="timeline-editorial-list">
                  {t.timeline.expItems.map((item, idx) => (
                    <article key={idx} className="timeline-editorial-row">
                      <span className="timeline-date num">{item.period}</span>
                      <h4 className="timeline-title">{item.title}</h4>
                      <div className="timeline-subtitle">{item.subtitle}</div>
                      <p className="timeline-description">{item.desc}</p>
                    </article>
                  ))}
                </div>
              </div>

              <div className="timeline-col timeline-col-main">
                <h3 className="timeline-col-title">
                  <span>{t.timeline.education}</span>
                  <span className="timeline-col-tag num">02 — EDU</span>
                </h3>
                <div className="timeline-editorial-list">
                  {t.timeline.eduItems.map((item, idx) => (
                    <article key={idx} className="timeline-editorial-row">
                      <span className="timeline-date num">{item.period}</span>
                      <h4 className="timeline-title">{item.title}</h4>
                      <div className="timeline-subtitle">{item.subtitle}</div>
                      <p className="timeline-description">{item.desc}</p>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Atmospheric Brutalist Contact Finale */}
        <section id="contact" className="contact-section">
          <div className="contact-ambient-glow" aria-hidden="true" />
          <div className="container">
            <div className="contact-stage" onMouseMove={handleSpotlightMove}>
              <div className="hero-status-pill contact-status-pill">
                <span className="hero-status-dot" aria-hidden="true" />
                <span>{t.contact.badge}</span>
              </div>

              <div className="contact-heading-block">
                <div className="section-eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  <span>{t.contact.eyebrow}</span>
                </div>
                <h2 className="contact-display-title">{t.contact.title}</h2>
                <p className="contact-lead">{t.contact.lead}</p>
              </div>

              <div className="contact-cta-row">
                <a href="mailto:mnafi151@gmail.com" className="contact-email-link">
                  <span>mnafi151@gmail.com</span>
                  <span className="contact-email-arrow" aria-hidden="true">
                    <ArrowUpRight size={28} />
                  </span>
                </a>

                <a
                  href="https://wa.me/6283815906766?text=Halo%20Ahmad%20Nafi%2C%20saya%20tertarik%20berdiskusi%20mengenai%20proyek."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary contact-wa-cta"
                >
                  <span>{t.contact.waBtn}</span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Architectural Monumental Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-top">
            <p className="footer-tagline">{t.footer.tagline}</p>

            <div className="footer-links-grid">
              <div className="footer-links-col">
                <div className="footer-col-title">{lang === 'id' ? 'Navigasi' : 'Navigation'}</div>
                <a href="#work" className="footer-link" onClick={(e) => { e.preventDefault(); scrollToSection('work'); }}>{t.nav.work}</a>
                <a href="#services" className="footer-link" onClick={(e) => { e.preventDefault(); scrollToSection('services'); }}>{t.nav.services}</a>
                <a href="#timeline" className="footer-link" onClick={(e) => { e.preventDefault(); scrollToSection('timeline'); }}>{t.nav.about}</a>
                <a href="#contact" className="footer-link" onClick={(e) => { e.preventDefault(); scrollToSection('contact'); }}>{t.nav.contact}</a>
              </div>
              <div className="footer-links-col">
                <div className="footer-col-title">{lang === 'id' ? 'Media Sosial' : 'Socials'}</div>
                <a href="https://www.instagram.com/anafffi?igsh=ZGszdG9sNnpvYTNm" target="_blank" rel="noopener noreferrer" className="footer-link">Instagram</a>
                <a href="https://www.linkedin.com/in/ahmad-nafi-04a6962b7" target="_blank" rel="noopener noreferrer" className="footer-link">LinkedIn</a>
                <a href="https://www.behance.net/kalunavisual1" target="_blank" rel="noopener noreferrer" className="footer-link">Behance</a>
              </div>
            </div>
          </div>

          <div className="footer-giant-text" aria-hidden="true">
            AHMAD NAFI
          </div>

          <div className="footer-bottom">
            <div className="footer-brand">Ahmad Nafi Studio</div>

            <div className="footer-bottom-links">
              <span>© 2026 Ahmad Nafi</span>
              <a href="#timeline" className="footer-link" onClick={(e) => { e.preventDefault(); scrollToSection('timeline'); }}>{t.footer.privacy}</a>
              <a href="#contact" className="footer-link" onClick={(e) => { e.preventDefault(); scrollToSection('contact'); }}>{t.footer.terms}</a>
              <span
                className="footer-link admin-trigger"
                onDoubleClick={() => {
                  setHasOpenedAdmin(true);
                  setIsAdminOpen(true);
                }}
                title={lang === 'id' ? 'Klik 2x untuk membuka Panel Admin' : 'Double click to open Admin Panel'}
              >
                {lang === 'id' ? 'Panel Admin' : 'Admin Panel'}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Admin Panel Drawer (lazy-loaded on first open) */}
      {hasOpenedAdmin && (
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <AdminPanel
              isOpen={isAdminOpen}
              onClose={() => setIsAdminOpen(false)}
              projects={projects}
              onUpdateProjects={setProjects}
              addToast={addToast}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Toast Notification Renderer */}
      <div className="toast-container">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="toast"
            >
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Floating Action Buttons */}
      <ChatBotButton lang={lang} />
      <WhatsAppButton phoneNumber="6283815906766" lang={lang} />

      {/* Loading Preloader */}
      {isLoading && <Preloader onComplete={() => setIsLoading(false)} />}
    </div>
  );
}

export default App;
