import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  Play,
  X,
  Calendar,
  User,
  Cpu,
  Link,
  Check,
  Grid,
  List,
  Globe,
  Monitor,
  Smartphone,
  RotateCw,
  ExternalLink,
  Image as ImageIcon
} from 'lucide-react';
import Masonry from './Masonry';
import { motion, AnimatePresence } from 'motion/react';

const INITIAL_VISIBLE_COUNT = 12;

const IFRAME_RESTRICTED_HOSTS = [
  'infinityfreeapp.com',
  'epizy.com',
  'rf.gd',
  'free.nf',
  'byethost'
];

const isIframeRestrictedHost = (url) => {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return IFRAME_RESTRICTED_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
};

const markImgLoaded = (el) => {
  if (el && el.complete && el.naturalWidth > 0) {
    el.classList.add('is-loaded');
  }
};

const handleImgLoad = (e) => {
  e.currentTarget.classList.add('is-loaded');
};

const getSafeLiveUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z]+:/i.test(trimmed)) return null;
  return `https://${trimmed}`;
};

const isVideoUrl = (url) => {
  if (!url) return false;
  if (url.startsWith('data:video/')) return true;
  const extension = url.split('.').pop().split('?')[0].toLowerCase();
  return ['mp4', 'webm', 'ogg', 'mov', 'quicktime'].includes(extension);
};

const isYouTubeUrl = (url) => {
  if (!url) return false;
  return url.includes('youtube.com') || url.includes('youtu.be');
};

const getYouTubeEmbedUrl = (url) => {
  if (!url) return '';
  let videoId = '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    videoId = match[2];
  }
  return videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0` : url;
};

const getYouTubeThumbnail = (url) => {
  if (!url) return '';
  let videoId = '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    videoId = match[2];
  }
  return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : '';
};

const formatSlugTitle = (slug) =>
  slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

const getProjectDisplayTitle = (project, lang = 'id') => {
  if (project?.title && project.title.trim()) {
    return project.title.trim();
  }

  const safeLive = getSafeLiveUrl(project?.liveUrl);
  if (safeLive) {
    try {
      const parsed = new URL(safeLive);
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length > 0) {
        return formatSlugTitle(segments[segments.length - 1]);
      }
      return parsed.hostname.replace(/^www\./i, '');
    } catch {
      return lang === 'id' ? 'Proyek Website Live' : 'Live Website Project';
    }
  }

  const fallbacksId = {
    web: 'Proyek Website Interaktif',
    uiux: 'Studi Kasus UI/UX',
    videography: 'Produksi Visual & Film',
    photography: 'Dokumentasi Fotografi',
    design: 'Eksplorasi Desain Grafis',
    random: 'Arsip Visual'
  };
  const fallbacksEn = {
    web: 'Interactive Web Project',
    uiux: 'UI/UX Case Study',
    videography: 'Visual & Film Production',
    photography: 'Photography Archive',
    design: 'Graphic Design Study',
    random: 'Visual Archive'
  };

  const dict = lang === 'id' ? fallbacksId : fallbacksEn;
  return dict[project?.category] || (lang === 'id' ? 'Karya Pilihan' : 'Selected Work');
};

const PortfolioGrid = ({
  projects = [],
  activeCategory,
  setActiveCategory,
  viewMode,
  setViewMode,
  addToast,
  onTrackProjectClick,
  onModalStateChange,
  lang = 'id'
}) => {
  const [selectedProject, setSelectedProject] = useState(null);
  const [hoveredProject, setHoveredProject] = useState(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [previewMode, setPreviewMode] = useState('live');
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [linkCopied, setLinkCopied] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [paginationState, setPaginationState] = useState({
    category: activeCategory,
    count: INITIAL_VISIBLE_COUNT
  });

  const visibleCount = paginationState.category === activeCategory
    ? paginationState.count
    : INITIAL_VISIBLE_COUNT;

  const buildCleanUrlWithoutProject = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('project');
    return `${url.pathname}${url.search}${url.hash}`;
  };

  const handleOpenProject = useCallback((project, { syncUrl = true } = {}) => {
    const safeUrl = getSafeLiveUrl(project?.liveUrl);
    const embedBlocked = isIframeRestrictedHost(safeUrl) || project?.embeddable === false;
    setPreviewMode(safeUrl && !embedBlocked ? 'live' : 'media');
    setPreviewDevice('desktop');
    setIframeLoaded(false);
    setIframeKey(0);
    setHoveredProject(null);
    setLinkCopied(false);
    setLightboxIndex(null);
    setSelectedProject(project);

    if (syncUrl && project?.id) {
      const url = new URL(window.location.href);
      if (url.searchParams.get('project') !== String(project.id)) {
        url.searchParams.set('project', String(project.id));
        window.history.pushState({ projectId: project.id }, '', `${url.pathname}${url.search}${url.hash}`);
      }
    }
  }, []);

  const handleListItemMouseMove = (e) => {
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return;
    setMousePosition({ x: e.clientX, y: e.clientY });
  };

  const handleListItemMouseEnter = (project) => {
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return;
    setHoveredProject(project);
  };

  const handleListItemMouseLeave = () => {
    setHoveredProject(null);
  };

  const handleCardSpotlight = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  useEffect(() => {
    onModalStateChange?.(Boolean(selectedProject));
    return () => {
      onModalStateChange?.(false);
    };
  }, [selectedProject, onModalStateChange]);

  useEffect(() => {
    if (selectedProject && onTrackProjectClick) {
      onTrackProjectClick(selectedProject.id);
    }
  }, [selectedProject, onTrackProjectClick]);

  const handleCopyLink = () => {
    if (!selectedProject) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?project=${encodeURIComponent(selectedProject.id)}`;

    const onSuccess = () => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
      if (addToast) addToast(lang === 'id' ? 'Link karya berhasil disalin!' : 'Project link copied to clipboard!');
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl)
        .then(onSuccess)
        .catch(() => {
          try {
            const ta = document.createElement('textarea');
            ta.value = shareUrl;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            onSuccess();
          } catch {
            if (addToast) addToast(lang === 'id' ? 'Gagal menyalin link!' : 'Failed to copy link!', 'error');
          }
        });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        onSuccess();
      } catch {
        if (addToast) addToast(lang === 'id' ? 'Gagal menyalin link!' : 'Failed to copy link!', 'error');
      }
    }
  };

  const handleCloseModal = useCallback(({ syncUrl = true } = {}) => {
    setLightboxIndex(null);
    setSelectedProject(null);
    setLinkCopied(false);
    if (syncUrl) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('project')) {
        window.history.replaceState({}, document.title, buildCleanUrlWithoutProject());
      }
    }
  }, []);

  // Open project automatically when visiting a direct ?project=ID share URL
  useEffect(() => {
    if (projects.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('project');
    if (projectId) {
      const match = projects.find(p => String(p.id) === String(projectId));
      if (match) {
        const timer = setTimeout(() => {
          handleOpenProject(match, { syncUrl: false });
        }, 120);
        return () => clearTimeout(timer);
      }
    }
  }, [projects, handleOpenProject]);

  // Sync modal state with browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const projectId = params.get('project');
      if (projectId) {
        const match = projects.find(p => String(p.id) === String(projectId));
        if (match) {
          handleOpenProject(match, { syncUrl: false });
          return;
        }
      }
      setLightboxIndex(null);
      setSelectedProject(null);
      setLinkCopied(false);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [projects, handleOpenProject]);

  // Reset modal scroll position to top when opened
  useEffect(() => {
    if (!selectedProject) return;
    const overlayEl = document.querySelector('.modal-overlay');
    if (overlayEl) {
      overlayEl.scrollTop = 0;
    }
  }, [selectedProject]);

  const categories = [
    { id: 'all', label: lang === 'id' ? 'Semua' : 'All' },
    { id: 'web', label: 'Website' },
    { id: 'uiux', label: 'UI/UX Design' },
    { id: 'photography', label: lang === 'id' ? 'Fotografi' : 'Photography' },
    { id: 'videography', label: lang === 'id' ? 'Videografi' : 'Videography' },
    { id: 'design', label: lang === 'id' ? 'Desain Grafis' : 'Graphic Design' },
    { id: 'random', label: 'Random Pict' }
  ];

  const categoryCounts = useMemo(() => {
    const counts = { all: 0 };
    for (const p of projects) {
      if (p.category !== 'random') counts.all += 1;
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [projects]);

  const filteredProjects = useMemo(
    () => (activeCategory === 'all'
      ? projects.filter(p => p.category !== 'random')
      : projects.filter(p => p.category === activeCategory)),
    [projects, activeCategory]
  );

  const visibleProjects = useMemo(
    () => filteredProjects.slice(0, visibleCount),
    [filteredProjects, visibleCount]
  );

  const remainingCount = Math.max(0, filteredProjects.length - visibleProjects.length);

  const getCategoryLabel = (catId) => {
    const found = categories.find(c => c.id === catId);
    return found ? found.label : catId;
  };

  const safeLiveUrl = selectedProject ? getSafeLiveUrl(selectedProject.liveUrl) : null;
  const isHostEmbedBlocked = Boolean(safeLiveUrl) && (isIframeRestrictedHost(safeLiveUrl) || selectedProject?.embeddable === false);
  const selectedDisplayTitle = selectedProject ? getProjectDisplayTitle(selectedProject, lang) : '';

  // Prev / Next project list inside modal
  const { prevProject, nextProject } = useMemo(() => {
    if (!selectedProject) return { prevProject: null, nextProject: null };
    const list = filteredProjects.some(p => p.id === selectedProject.id)
      ? filteredProjects
      : (selectedProject.category === 'random'
          ? projects.filter(p => p.category === 'random')
          : projects.filter(p => p.category !== 'random'));
    if (list.length <= 1) return { prevProject: null, nextProject: null };
    const idx = list.findIndex(p => p.id === selectedProject.id);
    if (idx === -1) return { prevProject: null, nextProject: null };
    return {
      prevProject: list[(idx - 1 + list.length) % list.length],
      nextProject: list[(idx + 1) % list.length]
    };
  }, [selectedProject, filteredProjects, projects]);

  // All zoomable images in the currently open project (main image + gallery photos)
  const lightboxImages = useMemo(() => {
    if (!selectedProject) return [];
    const imgs = [];
    const mainIsImg = selectedProject.mediaUrl
      && !isYouTubeUrl(selectedProject.mediaUrl)
      && selectedProject.mediaType !== 'video';
    if (mainIsImg) {
      imgs.push({ url: selectedProject.mediaUrl, alt: selectedDisplayTitle });
    }
    if (Array.isArray(selectedProject.gallery)) {
      selectedProject.gallery.forEach((item, idx) => {
        const url = typeof item === 'string' ? item : item?.url;
        if (url && !isVideoUrl(url)) {
          imgs.push({ url, alt: `${selectedDisplayTitle} — ${idx + 1}` });
        }
      });
    }
    return imgs;
  }, [selectedProject, selectedDisplayTitle]);

  // Keyboard navigation for Lightbox and Modal (Escape, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (!selectedProject) return;
    const handleKeyDown = (e) => {
      if (lightboxIndex !== null) {
        if (e.key === 'Escape') {
          setLightboxIndex(null);
        } else if (e.key === 'ArrowLeft' && lightboxImages.length > 1) {
          setLightboxIndex(prev => (prev - 1 + lightboxImages.length) % lightboxImages.length);
        } else if (e.key === 'ArrowRight' && lightboxImages.length > 1) {
          setLightboxIndex(prev => (prev + 1) % lightboxImages.length);
        }
        return;
      }

      if (e.key === 'Escape') {
        handleCloseModal();
      } else if (e.key === 'ArrowLeft' && prevProject) {
        handleOpenProject(prevProject);
      } else if (e.key === 'ArrowRight' && nextProject) {
        handleOpenProject(nextProject);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProject, lightboxIndex, lightboxImages.length, prevProject, nextProject, handleCloseModal, handleOpenProject]);

  const getLiveHost = (url) => {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  };

  const getCardSpanClass = (idx, totalCount) => {
    if (activeCategory !== 'all' || totalCount < 4) {
      return totalCount <= 2 ? 'card-span-half' : 'card-span-third';
    }
    const patternIdx = idx % 7;
    if (patternIdx === 0) return 'card-span-wide';
    if (patternIdx === 1) return 'card-span-narrow';
    if (patternIdx === 2) return 'card-span-narrow';
    if (patternIdx === 3) return 'card-span-wide';
    return 'card-span-third';
  };

  const clampedPreviewX = typeof window !== 'undefined'
    ? Math.max(16, Math.min(mousePosition.x + 28, window.innerWidth - 336))
    : mousePosition.x + 28;
  const clampedPreviewY = typeof window !== 'undefined'
    ? Math.max(88, Math.min(mousePosition.y - 110, window.innerHeight - 256))
    : mousePosition.y - 110;

  return (
    <div className="portfolio-content">
      {/* Fluid Editorial Filter & View Controls */}
      <div className="portfolio-controls">
        <div className="filter-tabs-wrapper">
          <div className="filter-tabs" role="group" aria-label={lang === 'id' ? 'Filter kategori portofolio' : 'Filter portfolio categories'}>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-tab ${activeCategory === cat.id ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
                aria-pressed={activeCategory === cat.id}
              >
                {activeCategory === cat.id && (
                  <motion.div
                    layoutId="activeCategoryPill"
                    className="filter-tab-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="filter-tab-text">
                  <span>{cat.label}</span>
                  <span className="filter-tab-count num">{categoryCounts[cat.id] || 0}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {activeCategory !== 'random' && (
          <div className="switcher-wrapper">
            <div className="view-switcher-toggle" role="group" aria-label={lang === 'id' ? 'Mode tampilan daftar' : 'Portfolio view mode'}>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`switcher-btn ${viewMode === 'grid' ? 'active' : ''}`}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid View"
              >
                {viewMode === 'grid' && (
                  <motion.span
                    layoutId="activeViewPill"
                    className="switcher-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="switcher-icon"><Grid size={15} aria-hidden="true" /></span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`switcher-btn ${viewMode === 'list' ? 'active' : ''}`}
                aria-pressed={viewMode === 'list'}
                aria-label="List View"
              >
                {viewMode === 'list' && (
                  <motion.span
                    layoutId="activeViewPill"
                    className="switcher-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="switcher-icon"><List size={15} aria-hidden="true" /></span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Portfolio Display Stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeCategory}-${viewMode}`}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="portfolio-stage-wrap"
        >
          {filteredProjects.length === 0 ? (
            <div className="portfolio-empty-state">
              {lang === 'id' ? 'Belum ada karya di kategori ini.' : 'No works found in this category yet.'}
            </div>
          ) : activeCategory === 'random' ? (
            <Masonry
              items={filteredProjects.map(project => ({
                id: project.id,
                img: isYouTubeUrl(project.mediaUrl) ? getYouTubeThumbnail(project.mediaUrl) : project.mediaUrl,
                project: {
                  ...project,
                  title: getProjectDisplayTitle(project, lang)
                }
              }))}
              onItemClick={handleOpenProject}
              stagger={0.035}
              scaleOnHover={true}
              hoverScale={1.04}
              blurToFocus={true}
              colorShiftOnHover={false}
            />
          ) : viewMode === 'list' ? (
            <>
              <div className="portfolio-list">
                {visibleProjects.map((project, index) => {
                const displayTitle = getProjectDisplayTitle(project, lang);
                const hasLive = Boolean(getSafeLiveUrl(project.liveUrl));
                return (
                  <div
                    key={project.id}
                    className="portfolio-list-item"
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => handleListItemMouseEnter(project)}
                    onMouseLeave={handleListItemMouseLeave}
                    onMouseMove={handleListItemMouseMove}
                    onClick={() => handleOpenProject(project)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenProject(project);
                      }
                    }}
                  >
                    <div className="list-item-left">
                      <span className="list-item-number num">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="list-item-category">
                        {getCategoryLabel(project.category)}
                      </span>
                      <h3 className="list-item-title">
                        <span>{displayTitle}</span>
                        {hasLive && (
                          <span className="list-live-badge">
                            <Globe size={12} aria-hidden="true" />
                            <span>Live Web</span>
                          </span>
                        )}
                      </h3>
                    </div>
                    <div className="list-item-arrow" aria-hidden="true">
                      <ArrowUpRight size={24} />
                    </div>
                  </div>
                );
              })}

              {/* Clamped Floating Hover Preview Card */}
              <AnimatePresence>
                {hoveredProject && (
                  <motion.div
                    className="floating-list-preview"
                    initial={{ opacity: 0, scale: 0.86 }}
                    animate={{
                      opacity: 1,
                      scale: 1,
                      x: clampedPreviewX,
                      y: clampedPreviewY
                    }}
                    exit={{ opacity: 0, scale: 0.86 }}
                    transition={{
                      type: 'spring',
                      stiffness: 360,
                      damping: 28,
                      x: { type: 'spring', stiffness: 260, damping: 24 },
                      y: { type: 'spring', stiffness: 260, damping: 24 }
                    }}
                  >
                    {(() => {
                      const isVid = hoveredProject.mediaType === 'video' && !isYouTubeUrl(hoveredProject.mediaUrl);
                      const posterImage = hoveredProject.poster || (hoveredProject.gallery && hoveredProject.gallery.find(g => g.url && !g.url.match(/\.(mp4|webm|ogg|mov)$/i))?.url) || '';

                      if (isVid && !posterImage) {
                        return (
                          <video
                            src={`${hoveredProject.mediaUrl}#t=0.1`}
                            preload="metadata"
                            muted
                            playsInline
                            className="floating-preview-media"
                          />
                        );
                      }

                      const imgSrc = posterImage || (isYouTubeUrl(hoveredProject.mediaUrl) ? getYouTubeThumbnail(hoveredProject.mediaUrl) : hoveredProject.mediaUrl);
                      return (
                        <img
                          src={imgSrc}
                          alt={getProjectDisplayTitle(hoveredProject, lang)}
                          className="floating-preview-media"
                        />
                      );
                    })()}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {remainingCount > 0 && (
              <div className="portfolio-load-more-wrap">
                <button
                  type="button"
                  className="portfolio-load-more-btn"
                  onClick={() => setPaginationState({ category: activeCategory, count: visibleCount + INITIAL_VISIBLE_COUNT })}
                >
                  <span>
                    {lang === 'id'
                      ? `Muat Karya Lainnya (+${remainingCount} tersisa)`
                      : `Load More Works (+${remainingCount} remaining)`}
                  </span>
                </button>
              </div>
            )}
          </>
          ) : (
            <>
              <div className="portfolio-grid">
                {visibleProjects.map((project, idx) => {
                  const displayTitle = getProjectDisplayTitle(project, lang);
                  const hasLive = Boolean(getSafeLiveUrl(project.liveUrl));
                  const isVid = project.mediaType === 'video' || isYouTubeUrl(project.mediaUrl);
                  const posterImage = project.poster || (project.gallery && project.gallery.find(g => g.url && !g.url.match(/\.(mp4|webm|ogg|mov)$/i))?.url) || '';
                  const spanClass = getCardSpanClass(idx, visibleProjects.length);

                  return (
                    <article
                      key={project.id}
                      className={`portfolio-card ${spanClass}`}
                      role="button"
                      tabIndex={0}
                      onMouseMove={handleCardSpotlight}
                      onClick={() => handleOpenProject(project)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenProject(project);
                        }
                      }}
                    >
                      <div className="portfolio-card-media-wrapper">
                        {hasLive && (
                          <div className="live-web-badge">
                            <span className="live-web-pulse" aria-hidden="true" />
                            <Globe size={12} aria-hidden="true" />
                            <span>Live Preview</span>
                          </div>
                        )}
                        {isVid && (
                          <div className="video-badge" aria-hidden="true">
                            <Play size={14} fill="currentColor" />
                          </div>
                        )}
                        {project.mediaType === 'video' && !isYouTubeUrl(project.mediaUrl) ? (
                          <video
                            src={posterImage || (project.mediaUrl && project.mediaUrl.includes('#t=')) ? project.mediaUrl : `${project.mediaUrl}#t=0.1`}
                            poster={posterImage || undefined}
                            className="portfolio-card-media"
                            muted
                            playsInline
                            loop
                            preload={posterImage ? 'none' : 'metadata'}
                            onMouseEnter={(e) => {
                              e.currentTarget.play().catch(() => {});
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.pause();
                              try {
                                e.currentTarget.currentTime = 0.1;
                              } catch {
                                // Ignore seek errors before metadata is ready
                              }
                            }}
                            onContextMenu={(e) => e.preventDefault()}
                          />
                        ) : (
                          <img
                            ref={markImgLoaded}
                            src={isYouTubeUrl(project.mediaUrl) ? getYouTubeThumbnail(project.mediaUrl) : project.mediaUrl}
                            alt={displayTitle}
                            className="portfolio-card-media fade-img"
                            loading="lazy"
                            decoding="async"
                            draggable="false"
                            onLoad={handleImgLoad}
                            onContextMenu={(e) => e.preventDefault()}
                          />
                        )}
                      </div>

                      <div className="portfolio-card-meta">
                        <div className="portfolio-card-meta-left">
                          <div className="portfolio-card-eyebrow">
                            <span className="portfolio-card-index num">{String(idx + 1).padStart(2, '0')}</span>
                            <span className="portfolio-card-sep" aria-hidden="true">/</span>
                            <span className="portfolio-card-cat">{getCategoryLabel(project.category)}</span>
                          </div>
                          <h3 className="portfolio-card-title">{displayTitle}</h3>
                        </div>
                        <span className="portfolio-card-arrow" aria-hidden="true">
                          <ArrowUpRight size={18} />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
              {remainingCount > 0 && (
                <div className="portfolio-load-more-wrap">
                  <button
                    type="button"
                    className="portfolio-load-more-btn"
                    onClick={() => setPaginationState({ category: activeCategory, count: visibleCount + INITIAL_VISIBLE_COUNT })}
                  >
                    <span>
                      {lang === 'id'
                        ? `Muat Karya Lainnya (+${remainingCount} tersisa)`
                        : `Load More Works (+${remainingCount} remaining)`}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Case Study & Interactive Live Website Preview Modal */}
      <AnimatePresence>
        {selectedProject && (
          <motion.div
            className="modal-overlay open"
            data-lenis-prevent="true"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail karya: ${selectedDisplayTitle}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseModal();
            }}
          >
            <div className="modal-controls">
              {safeLiveUrl && (
                <a
                  href={safeLiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="modal-control-btn"
                  title={lang === 'id' ? 'Buka Website Live' : 'Open Live Website'}
                  aria-label={lang === 'id' ? 'Buka website live di tab baru' : 'Open live website in new tab'}
                >
                  <ExternalLink size={18} />
                </a>
              )}
              <button
                type="button"
                className={`modal-control-btn ${linkCopied ? 'is-copied' : ''}`}
                onClick={handleCopyLink}
                title={linkCopied ? (lang === 'id' ? 'Link Tersalin' : 'Link Copied') : (lang === 'id' ? 'Salin Link Karya' : 'Copy Project Link')}
                aria-label={lang === 'id' ? 'Salin link karya ke clipboard' : 'Copy project link to clipboard'}
              >
                {linkCopied ? <Check size={18} /> : <Link size={18} />}
              </button>
              <button type="button" className="modal-control-btn modal-close-btn" onClick={() => handleCloseModal()} title="Tutup" aria-label="Tutup detail karya">
                <X size={18} />
              </button>
            </div>

            <motion.div
              className="modal-container"
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 18, opacity: 0 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="modal-header">
                <div className="modal-header-top">
                  <div className="modal-category-group">
                    <div className="modal-category">{getCategoryLabel(selectedProject.category)}</div>
                    {safeLiveUrl && (
                      <span className="modal-live-pill">
                        <span className="live-web-pulse" aria-hidden="true" />
                        <span>Live Demo</span>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={`modal-share-btn ${linkCopied ? 'is-copied' : ''}`}
                    onClick={handleCopyLink}
                  >
                    {linkCopied ? <Check size={14} aria-hidden="true" /> : <Link size={14} aria-hidden="true" />}
                    <span>
                      {linkCopied
                        ? (lang === 'id' ? 'Link Tersalin!' : 'Link Copied!')
                        : (lang === 'id' ? 'Salin Link Proyek' : 'Copy Project Link')}
                    </span>
                  </button>
                </div>
                <h1 className="modal-title">{selectedDisplayTitle}</h1>

                <div className="modal-metadata">
                  <div className="meta-item">
                    <div className="meta-item-title">
                      <User size={12} aria-hidden="true" />
                      <span>{lang === 'id' ? 'Klien' : 'Client'}</span>
                    </div>
                    <div className="meta-item-value">{selectedProject.client || (lang === 'id' ? 'Proyek Independen' : 'Independent Project')}</div>
                  </div>

                  <div className="meta-item">
                    <div className="meta-item-title">
                      <Calendar size={12} aria-hidden="true" />
                      <span>{lang === 'id' ? 'Tahun / Waktu' : 'Date'}</span>
                    </div>
                    <div className="meta-item-value">{selectedProject.date || '2025 — 2026'}</div>
                  </div>

                  <div className="meta-item">
                    <div className="meta-item-title">
                      <Cpu size={12} aria-hidden="true" />
                      <span>Software / Stack</span>
                    </div>
                    <div className="meta-tools">
                      {selectedProject.tools && selectedProject.tools.length > 0 ? (
                        selectedProject.tools.map((tool, idx) => (
                          <span key={idx} className="tool-tag">{tool}</span>
                        ))
                      ) : (
                        <span className="meta-item-value">—</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Main Media Visual / Interactive Web Preview */}
              <div className="modal-main-media">
                {safeLiveUrl && (
                  <div className="web-preview-toolbar">
                    <div className="web-preview-mode-tabs" role="tablist" aria-label={lang === 'id' ? 'Mode tampilan proyek' : 'Project view mode'}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === 'live'}
                        className={`web-preview-tab ${previewMode === 'live' ? 'active' : ''}`}
                        onClick={() => setPreviewMode('live')}
                      >
                        <Globe size={14} aria-hidden="true" />
                        <span>Live Preview</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === 'media'}
                        className={`web-preview-tab ${previewMode === 'media' ? 'active' : ''}`}
                        onClick={() => setPreviewMode('media')}
                      >
                        <ImageIcon size={14} aria-hidden="true" />
                        <span>Cover Media</span>
                      </button>
                    </div>

                    <div className="web-preview-actions">
                      {previewMode === 'live' && (
                        <>
                          <div className="web-viewport-switch" role="group" aria-label={lang === 'id' ? 'Ukuran layar preview' : 'Preview viewport size'}>
                            <button
                              type="button"
                              className={`web-viewport-btn ${previewDevice === 'desktop' ? 'active' : ''}`}
                              onClick={() => setPreviewDevice('desktop')}
                              aria-pressed={previewDevice === 'desktop'}
                              title="Desktop View"
                            >
                              <Monitor size={14} aria-hidden="true" />
                              <span>Desktop</span>
                            </button>
                            <button
                              type="button"
                              className={`web-viewport-btn ${previewDevice === 'mobile' ? 'active' : ''}`}
                              onClick={() => setPreviewDevice('mobile')}
                              aria-pressed={previewDevice === 'mobile'}
                              title="Mobile View (390px)"
                            >
                              <Smartphone size={14} aria-hidden="true" />
                              <span>Mobile</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            className="web-preview-refresh-btn"
                            onClick={() => {
                              setIframeLoaded(false);
                              setIframeKey(prev => prev + 1);
                            }}
                            title={lang === 'id' ? 'Muat ulang preview' : 'Reload preview'}
                            aria-label={lang === 'id' ? 'Muat ulang preview' : 'Reload preview'}
                          >
                            <RotateCw size={14} aria-hidden="true" />
                          </button>
                        </>
                      )}

                      <a
                        href={safeLiveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="web-preview-visit-btn"
                      >
                        <span>{lang === 'id' ? 'Buka Situs' : 'Open Site'}</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )}

                {safeLiveUrl && previewMode === 'live' ? (
                  <div className={`web-preview-stage ${previewDevice === 'mobile' ? 'is-mobile' : ''}`}>
                    <div className="web-preview-frame-shell">
                      {!iframeLoaded && (
                        <div className="web-preview-loading">
                          <div className="web-preview-spinner" />
                          <span>{lang === 'id' ? 'Memuat live website interaktif...' : 'Loading interactive website preview...'}</span>
                        </div>
                      )}
                      <iframe
                        key={`${selectedProject.id}-${iframeKey}`}
                        src={safeLiveUrl}
                        title={`${selectedDisplayTitle} — Live Preview`}
                        className="web-preview-iframe"
                        onLoad={() => setIframeLoaded(true)}
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                        loading="lazy"
                      />
                    </div>
                    <div className="web-preview-footer-bar">
                      <span className="web-preview-host">{getLiveHost(safeLiveUrl)}</span>
                      <div className="web-preview-fallback-links">
                        <span>{lang === 'id' ? 'Preview terblokir browser?' : 'Preview blocked by host?'}</span>
                        <button type="button" className="web-preview-inline-btn" onClick={() => setPreviewMode('media')}>
                          {lang === 'id' ? 'Lihat Cover' : 'View Cover'}
                        </button>
                        <a href={safeLiveUrl} target="_blank" rel="noopener noreferrer" className="web-preview-inline-link">
                          {lang === 'id' ? 'Buka Tab Baru' : 'Open New Tab'}
                        </a>
                      </div>
                    </div>
                  </div>
                ) : isYouTubeUrl(selectedProject.mediaUrl) ? (
                  <div className="modal-youtube-wrapper">
                    <iframe
                      src={getYouTubeEmbedUrl(selectedProject.mediaUrl)}
                      title={selectedDisplayTitle}
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                ) : selectedProject.mediaType === 'video' ? (
                  <video
                    src={selectedProject.mediaUrl}
                    poster={selectedProject.poster || undefined}
                    controls
                    controlsList="nodownload nofullscreen"
                    onContextMenu={(e) => e.preventDefault()}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="modal-video-player"
                  />
                ) : (
                  <div className="modal-main-img-wrap">
                    <img
                      ref={markImgLoaded}
                      src={selectedProject.mediaUrl}
                      alt={selectedDisplayTitle}
                      className="fade-img modal-zoomable-img"
                      decoding="async"
                      onLoad={handleImgLoad}
                      onClick={() => setLightboxIndex(0)}
                      onContextMenu={(e) => e.preventDefault()}
                      draggable="false"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                    <button
                      type="button"
                      className="modal-zoom-hint"
                      onClick={() => setLightboxIndex(0)}
                      aria-label={lang === 'id' ? 'Perbesar gambar' : 'Zoom image'}
                    >
                      <ZoomIn size={14} aria-hidden="true" />
                      <span>{lang === 'id' ? 'Perbesar' : 'Zoom'}</span>
                    </button>
                    {safeLiveUrl && isHostEmbedBlocked && (
                      <div className="web-embed-notice-bar">
                        <div className="web-embed-notice-copy">
                          <span className="web-preview-host">{getLiveHost(safeLiveUrl)}</span>
                          <span>
                            {lang === 'id'
                              ? 'Hosting situs ini mewajibkan preview dibuka langsung di tab baru untuk keamanan cookie.'
                              : 'This host requires opening the live site directly in a new tab due to cross-site cookie policy.'}
                          </span>
                        </div>
                        <a
                          href={safeLiveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="web-embed-notice-cta"
                        >
                          <span>{lang === 'id' ? 'Buka Live Website' : 'Open Live Website'}</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Structured Case Study Summary (for Web / Featured Projects) */}
              {selectedProject.caseStudy && (
                <section className="modal-case-study" aria-label={lang === 'id' ? 'Ringkasan Studi Kasus' : 'Case Study Summary'}>
                  <div className="case-study-head">
                    <span className="case-study-eyebrow num">
                      {lang === 'id' ? 'STUDI KASUS // RINGKASAN' : 'CASE STUDY // OVERVIEW'}
                    </span>
                    {selectedProject.caseStudy.role && (
                      <span className="case-study-role">{selectedProject.caseStudy.role}</span>
                    )}
                  </div>

                  <div className="case-study-grid">
                    {selectedProject.caseStudy.challenge && (
                      <div className="case-study-card">
                        <div className="case-study-label num">
                          01 / {lang === 'id' ? 'Tantangan' : 'Challenge'}
                        </div>
                        <p className="case-study-copy">
                          {lang === 'en' && selectedProject.caseStudy.challengeEn
                            ? selectedProject.caseStudy.challengeEn
                            : selectedProject.caseStudy.challenge}
                        </p>
                      </div>
                    )}
                    {selectedProject.caseStudy.solution && (
                      <div className="case-study-card">
                        <div className="case-study-label num">
                          02 / {lang === 'id' ? 'Solusi & Eksekusi' : 'Solution & Build'}
                        </div>
                        <p className="case-study-copy">
                          {lang === 'en' && selectedProject.caseStudy.solutionEn
                            ? selectedProject.caseStudy.solutionEn
                            : selectedProject.caseStudy.solution}
                        </p>
                      </div>
                    )}
                  </div>

                  {Array.isArray(selectedProject.caseStudy.highlights) && selectedProject.caseStudy.highlights.length > 0 && (
                    <div className="case-study-highlights">
                      <div className="case-study-label num">
                        03 / {lang === 'id' ? 'Fitur & Hasil Utama' : 'Key Features & Impact'}
                      </div>
                      <ul className="case-study-chips">
                        {(lang === 'en' && Array.isArray(selectedProject.caseStudy.highlightsEn)
                          ? selectedProject.caseStudy.highlightsEn
                          : selectedProject.caseStudy.highlights
                        ).map((item, idx) => (
                          <li key={idx} className="case-study-chip">{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {/* Project Story / Description */}
              {selectedProject.description && selectedProject.description.trim() && (
                <div className="modal-description">
                  <p>{selectedProject.description}</p>
                </div>
              )}

              {/* Additional Gallery Items */}
              {selectedProject.gallery && selectedProject.gallery.length > 0 && (
                <div className="modal-gallery-section">
                  <h4 className="modal-gallery-heading">
                    {lang === 'id' ? 'Galeri Dokumentasi' : 'Documentation Gallery'}
                  </h4>
                  <div className="modal-gallery">
                    {selectedProject.gallery.map((item, index) => {
                      const url = typeof item === 'string' ? item : item.url;
                      const layout = typeof item === 'string' ? 'full' : (item.layout || 'full');
                      const padding = typeof item === 'string' ? false : (item.padding || false);
                      const isSplit = layout === 'half';
                      const isThird = layout === 'third';
                      return (
                        <div key={index} className={`modal-gallery-item ${isSplit ? 'split' : isThird ? 'third' : ''} ${padding ? 'padded-item' : ''}`}>
                          {isVideoUrl(url) ? (
                            <video
                              src={url}
                              controls
                              controlsList="nodownload nofullscreen"
                              preload="none"
                              onContextMenu={(e) => e.preventDefault()}
                              playsInline
                              className={padding ? 'gallery-media-padded' : 'gallery-media-full'}
                            />
                          ) : (
                            <img
                              ref={markImgLoaded}
                              src={url}
                              alt={`${selectedDisplayTitle} Gallery ${index + 1}`}
                              loading="lazy"
                              decoding="async"
                              onLoad={handleImgLoad}
                              onClick={() => {
                                const lbIdx = lightboxImages.findIndex(img => img.url === url);
                                if (lbIdx > -1) setLightboxIndex(lbIdx);
                              }}
                              onContextMenu={(e) => e.preventDefault()}
                              draggable="false"
                              className={`${padding ? 'gallery-media-padded' : 'gallery-media-full'} fade-img modal-zoomable-img`}
                              onError={(e) => {
                                e.target.style.display = 'none';
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Prev / Next Project Navigation */}
              {(prevProject || nextProject) && (
                <nav className="modal-prev-next" aria-label={lang === 'id' ? 'Navigasi antar karya' : 'Project navigation'}>
                  {prevProject ? (
                    <button
                      type="button"
                      className="modal-nav-card modal-nav-prev"
                      onClick={() => handleOpenProject(prevProject)}
                    >
                      <span className="modal-nav-eyebrow num">
                        <ArrowLeft size={14} aria-hidden="true" />
                        <span>{lang === 'id' ? 'Karya Sebelumnya' : 'Previous Work'}</span>
                      </span>
                      <span className="modal-nav-title">{getProjectDisplayTitle(prevProject, lang)}</span>
                      <span className="modal-nav-cat">{getCategoryLabel(prevProject.category)}</span>
                    </button>
                  ) : <div />}

                  {nextProject ? (
                    <button
                      type="button"
                      className="modal-nav-card modal-nav-next"
                      onClick={() => handleOpenProject(nextProject)}
                    >
                      <span className="modal-nav-eyebrow num">
                        <span>{lang === 'id' ? 'Karya Berikutnya' : 'Next Work'}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </span>
                      <span className="modal-nav-title">{getProjectDisplayTitle(nextProject, lang)}</span>
                      <span className="modal-nav-cat">{getCategoryLabel(nextProject.category)}</span>
                    </button>
                  ) : <div />}
                </nav>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Photo Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && lightboxImages[lightboxIndex] && (
          <motion.div
            className="lightbox-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'id' ? 'Pratinjau foto layar penuh' : 'Full-screen photo lightbox'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxIndex(null);
            }}
          >
            <div className="lightbox-topbar">
              <span className="lightbox-counter num">
                {String(lightboxIndex + 1).padStart(2, '0')} / {String(lightboxImages.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                className="modal-control-btn modal-close-btn"
                onClick={() => setLightboxIndex(null)}
                aria-label={lang === 'id' ? 'Tutup pratinjau penuh' : 'Close lightbox'}
              >
                <X size={18} />
              </button>
            </div>

            {lightboxImages.length > 1 && (
              <button
                type="button"
                className="lightbox-arrow lightbox-arrow-prev"
                onClick={() => setLightboxIndex((lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length)}
                aria-label={lang === 'id' ? 'Foto sebelumnya' : 'Previous photo'}
              >
                <ChevronLeft size={24} />
              </button>
            )}

            <img
              src={lightboxImages[lightboxIndex].url}
              alt={lightboxImages[lightboxIndex].alt}
              className="lightbox-img"
              draggable="false"
              onContextMenu={(e) => e.preventDefault()}
            />

            {lightboxImages.length > 1 && (
              <button
                type="button"
                className="lightbox-arrow lightbox-arrow-next"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % lightboxImages.length)}
                aria-label={lang === 'id' ? 'Foto berikutnya' : 'Next photo'}
              >
                <ChevronRight size={24} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PortfolioGrid;
