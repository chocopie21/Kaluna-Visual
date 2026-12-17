import { useState, useEffect, useRef } from 'react';
import { X, Lock, Plus, Trash2, Upload, Edit2, ArrowLeft, Calendar, User, Cpu, TrendingUp, Smartphone, Globe, Monitor } from 'lucide-react';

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

const normalizeProjectList = (list = []) =>
  list.map((proj) => ({
    ...proj,
    mediaUrl: normalizeAssetPath(proj.mediaUrl),
    poster: normalizeAssetPath(proj.poster),
    gallery: Array.isArray(proj.gallery) ? proj.gallery.map(normalizeAssetPath) : []
  }));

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

const getCategoryLabel = (cat) => {
  const labels = {
    photography: 'Fotografi',
    videography: 'Videografi',
    design: 'Desain Grafis',
    uiux: 'UI/UX Design',
    web: 'Website',
    random: 'Random Pict'
  };
  return labels[cat] || cat;
};

const createEmptyAnalytics = () => ({
  version: 2,
  totalViews: 0,
  totalClicks: 0,
  dailyViews: [0, 0, 0, 0, 0, 0, 0],
  projectClicks: {},
  categoryViews: {},
  deviceShare: { desktop: 0, mobile: 0 },
  sourceShare: { direct: 0, social: 0, search: 0 }
});

const AdminPanel = ({ isOpen, onClose, projects = [], onUpdateProjects, addToast }) => {
  const [passcode, setPasscode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState('manage'); // 'add', 'manage', or 'analytics'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  
  // Drag and Drop Sorting States
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const localIdCounterRef = useRef(1);

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDragEnter = (e, index) => {
    e.preventDefault();
    if (index !== draggedIndex) {
      setDragOverIndex(index);
    }
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = async (e, index) => {
    e.preventDefault();
    setDragOverIndex(null);
    if (draggedIndex === null || draggedIndex === index) return;

    const reordered = [...projects];
    const [draggedItem] = reordered.splice(draggedIndex, 1);
    reordered.splice(index, 0, draggedItem);

    // Update parent state
    onUpdateProjects(reordered);

    // Save reordered projects
    try {
      let reorderSuccess = false;
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('./api/projects/reorder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reordered)
          });
          if (res.ok) {
            reorderSuccess = true;
            localStorage.removeItem('local_portfolio_projects');
            localStorage.removeItem('local_deleted_project_ids');
          }
        } catch (err) {
          console.warn('API reorder call failed, using localStorage fallback', err);
        }
      }

      if (!reorderSuccess) {
        localStorage.setItem('local_portfolio_projects', JSON.stringify(reordered));
      }
      
      addToast('Urutan karya berhasil diperbarui!', 'success');
    } catch (err) {
      addToast('Gagal menyimpan urutan: ' + err.message, 'error');
    }
    
    setDraggedIndex(null);
  };

  // Load Local / Dev Analytics (no fake hardcoded seed data)
  const loadAnalytics = async () => {
    try {
      let data = {};
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('./api/analytics');
          if (res.ok) {
            data = await res.json();
          }
        } catch (err) {
          console.warn('API analytics load failed, using local storage fallback', err);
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

      const empty = createEmptyAnalytics();
      const normalized = {
        ...empty,
        ...data,
        dailyViews: Array.isArray(data?.dailyViews) && data.dailyViews.length === 7 ? data.dailyViews : empty.dailyViews,
        projectClicks: data?.projectClicks && typeof data.projectClicks === 'object' ? data.projectClicks : {},
        categoryViews: data?.categoryViews && typeof data.categoryViews === 'object' ? data.categoryViews : {},
        deviceShare: { ...empty.deviceShare, ...(data?.deviceShare || {}) },
        sourceShare: { ...empty.sourceShare, ...(data?.sourceShare || {}) }
      };

      setAnalytics(normalized);
    } catch (err) {
      console.error('Failed to load analytics', err);
      setAnalytics(createEmptyAnalytics());
    }
  };

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadAnalytics();
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated, projects]);

  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('photography');
  const [description, setDescription] = useState('');
  const [client, setClient] = useState('');
  const [date, setDate] = useState('');
  const [tools, setTools] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [mediaType, setMediaType] = useState('image');
  const [galleryPreviews, setGalleryPreviews] = useState([]);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');

  const expectedPasscode = import.meta.env.DEV
    ? (import.meta.env.VITE_ADMIN_PASSCODE || 'admin123')
    : (import.meta.env.VITE_ADMIN_PASSCODE || '');

  // Login handler
  const handleLogin = (e) => {
    e.preventDefault();
    if (!expectedPasscode) {
      addToast('Panel Admin hanya aktif pada mode dev lokal kecuali dikonfigurasi.', 'error');
      return;
    }
    if (passcode === expectedPasscode) {
      setIsAuthenticated(true);
      addToast('Login admin berhasil', 'success');
      setPasscode('');
    } else {
      addToast('Passcode salah!', 'error');
    }
  };

  // Convert File to Base64
  const toBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });

  // Compress image on the client side before uploading
  const compressImage = (file, maxDim = 1920, quality = 0.8) => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/')) {
        resolve(file);
        return;
      }

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL('image/webp', quality);
          
          fetch(compressedDataUrl)
            .then(res => res.blob())
            .then(blob => {
              const compressedFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", {
                type: 'image/webp',
                lastModified: Date.now()
              });
              resolve(compressedFile);
            })
            .catch(() => resolve(file));
        };
        img.onerror = () => resolve(file);
      };
      reader.onerror = () => resolve(file);
    });
  };

  // Handle Main Media Selection
  const handleMediaChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setMediaFile(file);
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    setMediaType(type);

    const reader = new FileReader();
    reader.onload = () => {
      setMediaPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Handle Gallery Selection
  const handleGalleryChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        setGalleryPreviews(prev => [...prev, { url: reader.result, layout: 'full', padding: false, file }]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Drag and Drop Handlers for Media Utama
  const handleMediaDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleMediaDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingMedia(true);
  };

  const handleMediaDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingMedia(false);
  };

  const handleMediaDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingMedia(false);

    const file = e.dataTransfer.files[0];
    if (!file) return;

    setMediaFile(file);
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    setMediaType(type);

    const reader = new FileReader();
    reader.onload = () => {
      setMediaPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Drag and Drop Handlers for Galeri Tambahan
  const handleGalleryDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleGalleryDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingGallery(true);
  };

  const handleGalleryDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingGallery(false);
  };

  const handleGalleryDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingGallery(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;

    // Filter to only include images and videos for gallery
    const allowedFiles = files.filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (allowedFiles.length === 0) {
      addToast('Hanya file gambar & video yang didukung untuk galeri tambahan!', 'error');
      return;
    }

    allowedFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        setGalleryPreviews(prev => [...prev, { url: reader.result, layout: 'full', padding: false, file }]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Handle start editing project
  const handleStartEdit = (project) => {
    setEditingProject(project);
    setTitle(project.title || '');
    setCategory(project.category || 'photography');
    setDescription(project.description || '');
    setClient(project.client || '');
    setDate(project.date || '');
    setTools(project.tools ? project.tools.join(', ') : '');
    setMediaPreview(project.mediaUrl || '');
    setMediaType(project.mediaType || 'image');
    setMediaFile(null); // Reset new file upload
    
    const isYT = project.mediaUrl && (project.mediaUrl.includes('youtube.com') || project.mediaUrl.includes('youtu.be'));
    setYoutubeUrl(isYT ? project.mediaUrl : '');
    setLiveUrl(project.liveUrl || '');
    
    // Normalize gallery entries (both string and object support)
    const normalizedGallery = (project.gallery || []).map(item => 
      typeof item === 'string' ? { url: item, layout: 'full', padding: false } : { padding: false, ...item }
    );
    setGalleryPreviews(normalizedGallery);
    setActiveTab('add'); // Switch to form tab
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    setEditingProject(null);
    resetForm();
  };

  // Remove item from gallery
  const handleRemoveGalleryItem = (idx) => {
    setGalleryPreviews(prev => prev.filter((_, i) => i !== idx));
  };

  // Move gallery item (reorder)
  const handleMoveGalleryItem = (idx, direction) => {
    const newPreviews = [...galleryPreviews];
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= newPreviews.length) return;

    // Swap items
    const temp = newPreviews[idx];
    newPreviews[idx] = newPreviews[targetIdx];
    newPreviews[targetIdx] = temp;

    setGalleryPreviews(newPreviews);
  };

  // Toggle layout between 'full', 'half', and 'third'
  const handleToggleGalleryLayout = (idx) => {
    setGalleryPreviews(prev => prev.map((item, i) => {
      if (i === idx) {
        let nextLayout = 'half';
        if (item.layout === 'half') nextLayout = 'third';
        else if (item.layout === 'third') nextLayout = 'full';
        return { ...item, layout: nextLayout };
      }
      return item;
    }));
  };

  // Toggle padding (breathing room)
  const handleToggleGalleryPadding = (idx) => {
    setGalleryPreviews(prev => prev.map((item, i) => {
      if (i === idx) {
        return { ...item, padding: !item.padding };
      }
      return item;
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      addToast('Harap masukkan judul karya!', 'error');
      return;
    }
    if (!mediaFile && !mediaPreview) {
      addToast('Harap unggah media utama!', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      let finalMediaUrl = mediaPreview;
      let finalMediaType = mediaType;

      if (youtubeUrl) {
        finalMediaUrl = youtubeUrl;
        finalMediaType = 'video';
      }

      const finalGalleryItems = [];

      // 1. Upload Main Media to Local Storage / Server API
      if (mediaFile) {
        let fileToUpload = mediaFile;
        if (mediaFile.type.startsWith('image/')) {
          fileToUpload = await compressImage(mediaFile);
        }
        const base64Data = await toBase64(fileToUpload);
        if (import.meta.env.DEV) {
          try {
            const res = await fetch('./api/upload', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: fileToUpload.name,
                type: fileToUpload.type,
                data: base64Data
              })
            });
            if (res.ok) {
              const data = await res.json();
              finalMediaUrl = data.url;
            } else {
              console.warn('API upload failed, falling back to base64');
            }
          } catch (apiErr) {
            console.warn('API connection failed, falling back to base64 storage', apiErr);
          }
        }
      }

      // 2. Upload new Gallery Files or preserve existing URLs
      for (let i = 0; i < galleryPreviews.length; i++) {
        const item = galleryPreviews[i];
        if (item.file) {
          let fileToUpload = item.file;
          if (item.file.type.startsWith('image/')) {
            fileToUpload = await compressImage(item.file);
          }
          const base64Data = await toBase64(fileToUpload);
          let uploadedUrl = item.url;
          if (import.meta.env.DEV) {
            try {
              const res = await fetch('./api/upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: fileToUpload.name,
                  type: fileToUpload.type,
                  data: base64Data
                })
              });
              if (res.ok) {
                const data = await res.json();
                uploadedUrl = data.url;
              } else {
                console.warn('Gallery API upload failed, falling back to base64');
              }
            } catch (apiErr) {
              console.warn('Gallery API upload error, falling back to base64 storage', apiErr);
            }
          }
          finalGalleryItems.push({ url: uploadedUrl, layout: item.layout, padding: !!item.padding });
        } else {
          finalGalleryItems.push({ url: item.url, layout: item.layout, padding: !!item.padding });
        }
      }

      // 3. Save Project object
      const toolsArray = tools.split(',').map(t => t.trim()).filter(t => t.length > 0);
      const trimmedLiveUrl = liveUrl.trim();
      let normalizedLiveUrl = '';
      if (trimmedLiveUrl) {
        if (/^https?:\/\//i.test(trimmedLiveUrl)) {
          normalizedLiveUrl = trimmedLiveUrl;
        } else if (!/^[a-z]+:/i.test(trimmedLiveUrl)) {
          normalizedLiveUrl = `https://${trimmedLiveUrl}`;
        }
      }

      const projectData = {
        title: trimmedTitle,
        category,
        description: description.trim(),
        client: client.trim(),
        date: date.trim(),
        tools: toolsArray,
        featured: true,
        mediaType: finalMediaType,
        mediaUrl: finalMediaUrl,
        gallery: finalGalleryItems,
        liveUrl: normalizedLiveUrl
      };

      if (editingProject) {
        projectData.id = editingProject.id;
        if (editingProject.poster) projectData.poster = editingProject.poster;
        if (editingProject.caseStudy) projectData.caseStudy = editingProject.caseStudy;
      }

      let saveSuccess = false;
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('./api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(projectData)
          });
          if (res.ok) {
            const data = await res.json();
            let refreshed = false;
            try {
              const refreshedRes = await fetch('./data.json');
              if (refreshedRes.ok) {
                const refreshedData = await refreshedRes.json();
                if (Array.isArray(refreshedData)) {
                  localStorage.removeItem('local_portfolio_projects');
                  localStorage.removeItem('local_deleted_project_ids');
                  onUpdateProjects(normalizeProjectList(refreshedData));
                  refreshed = true;
                }
              }
            } catch (fetchErr) {
              console.warn('Failed to fetch updated data.json, falling back to local state insert', fetchErr);
            }

            if (!refreshed) {
              if (editingProject) {
                onUpdateProjects(normalizeProjectList(projects.map(p => p.id === editingProject.id ? { ...p, ...projectData } : p)));
              } else {
                onUpdateProjects(normalizeProjectList([data.project, ...projects]));
              }
            }
            saveSuccess = true;
          }
        } catch (err) {
          console.warn('Save API call failed, using localStorage fallback', err);
        }
      }

      if (!saveSuccess) {
        // Fallback for offline / static hosting mode: upsert into localStorage so edits survive reload
        let localSaved = [];
        try {
          localSaved = JSON.parse(localStorage.getItem('local_portfolio_projects') || '[]');
          if (!Array.isArray(localSaved)) localSaved = [];
        } catch {
          localSaved = [];
        }

        if (editingProject) {
          const updatedProject = { ...editingProject, ...projectData };
          const existsInLocal = localSaved.some(p => p.id === editingProject.id);
          const updatedLocal = existsInLocal
            ? localSaved.map(p => p.id === editingProject.id ? updatedProject : p)
            : [updatedProject, ...localSaved];
          localStorage.setItem('local_portfolio_projects', JSON.stringify(updatedLocal));
          onUpdateProjects(normalizeProjectList(projects.map(p => p.id === editingProject.id ? updatedProject : p)));
        } else {
          const genId = typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `local-${++localIdCounterRef.current}`;
          const newProject = { ...projectData, id: genId };
          localSaved.unshift(newProject);
          localStorage.setItem('local_portfolio_projects', JSON.stringify(localSaved));
          onUpdateProjects(normalizeProjectList([newProject, ...projects]));
        }
      }

      addToast(editingProject ? 'Perubahan berhasil disimpan!' : 'Karya baru berhasil diterbitkan!', 'success');
      resetForm();
      setEditingProject(null);
      setActiveTab('manage');
    } catch (err) {
      addToast('Gagal mempublikasikan karya: ' + err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Project Delete
  const handleDelete = async (id) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus karya ini?')) return;

    try {
      let deleteSuccess = false;
      if (import.meta.env.DEV) {
        try {
          const res = await fetch('./api/projects/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
          });
          if (res.ok) {
            const refreshedRes = await fetch('./data.json');
            if (refreshedRes.ok) {
              const refreshedData = await refreshedRes.json();
              localStorage.removeItem('local_portfolio_projects');
              localStorage.removeItem('local_deleted_project_ids');
              onUpdateProjects(normalizeProjectList(refreshedData));
            } else {
              onUpdateProjects(projects.filter(p => p.id !== id));
            }
            deleteSuccess = true;
          }
        } catch (err) {
          console.warn('Could not delete from server, using local update', err);
        }
      }

      if (!deleteSuccess) {
        // Fallback for offline mode / localStorage: persist deleted ID so data.json item stays removed on reload
        onUpdateProjects(projects.filter(p => p.id !== id));
        let localSaved = [];
        try {
          localSaved = JSON.parse(localStorage.getItem('local_portfolio_projects') || '[]');
          if (!Array.isArray(localSaved)) localSaved = [];
        } catch {
          localSaved = [];
        }
        localStorage.setItem('local_portfolio_projects', JSON.stringify(localSaved.filter(p => p.id !== id)));

        let deletedIds = [];
        try {
          deletedIds = JSON.parse(localStorage.getItem('local_deleted_project_ids') || '[]');
          if (!Array.isArray(deletedIds)) deletedIds = [];
        } catch {
          deletedIds = [];
        }
        if (!deletedIds.includes(id)) {
          deletedIds.push(id);
          localStorage.setItem('local_deleted_project_ids', JSON.stringify(deletedIds));
        }
      }

      addToast('Karya berhasil dihapus!', 'success');
    } catch (err) {
      addToast('Gagal menghapus karya: ' + err.message, 'error');
    }
  };

  const resetForm = () => {
    setTitle('');
    setCategory('photography');
    setDescription('');
    setClient('');
    setDate('');
    setTools('');
    setMediaFile(null);
    setMediaPreview('');
    setMediaType('image');
    setGalleryPreviews([]);
    setYoutubeUrl('');
    setLiveUrl('');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setEditingProject(null);
    resetForm();
    addToast('Logout berhasil', 'success');
  };

  const renderSVGChart = () => {
    if (!analytics || !analytics.dailyViews) return null;
    
    const views = analytics.dailyViews;
    const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    
    const width = 600;
    const height = 150;
    const padding = 25;
    
    const maxVal = Math.max(...views, 10);
    const minVal = 0;
    const valRange = maxVal - minVal;
    
    const points = views.map((val, i) => {
      const x = padding + (i / (views.length - 1)) * (width - padding * 2);
      const y = height - padding - ((val - minVal) / valRange) * (height - padding * 2);
      return { x, y, val };
    });
    
    const lineD = points.reduce((acc, p, i) => i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`, '');
    const areaD = `${lineD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`;
    
    return (
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--text-primary)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--text-primary)" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
          const y = padding + ratio * (height - padding * 2);
          return (
            <line
              key={i}
              x1={padding}
              y1={y}
              x2={width - padding}
              y2={y}
              className="chart-grid-line"
            />
          );
        })}
        
        <path d={areaD} fill="url(#chartGradient)" />
        <path d={lineD} className="chart-line" />
        
        {points.map((p, i) => (
          <g key={i}>
            <circle
              cx={p.x}
              cy={p.y}
              r="4"
              className="chart-point"
              title={`${days[i]}: ${p.val} views`}
            />
            <text
              x={p.x}
              y={p.y - 8}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--text-primary)"
            >
              {p.val}
            </text>
            <text
              x={p.x}
              y={height - 6}
              textAnchor="middle"
              fontSize="9"
              fontWeight="500"
              fill="var(--text-tertiary)"
            >
              {days[i]}
            </text>
          </g>
        ))}
      </svg>
    );
  };

  const renderPopularityList = () => {
    if (!analytics || !analytics.projectClicks) return null;
    
    const sortedProjects = [...projects].map(p => {
      const clicks = analytics.projectClicks[p.id] || 0;
      return { ...p, clicks };
    }).sort((a, b) => b.clicks - a.clicks);
    
    const maxClicks = Math.max(...sortedProjects.map(p => p.clicks), 1);
    
    return (
      <div className="analytics-popularity-list">
        {sortedProjects.map((p) => {
          const clickPercent = (p.clicks / maxClicks) * 100;
          return (
            <div key={p.id} className="analytics-popularity-item">
              <div className="analytics-popularity-info">
                { (p.mediaType === 'video' || isVideoUrl(p.mediaUrl)) && !isYouTubeUrl(p.mediaUrl) ? (
                  <video
                    src={p.mediaUrl}
                    className="analytics-popularity-thumb"
                    muted
                    playsInline
                    style={{ objectFit: 'cover' }}
                  />
                ) : (
                  <img
                    src={isYouTubeUrl(p.mediaUrl) ? getYouTubeThumbnail(p.mediaUrl) : p.mediaUrl}
                    alt={p.title}
                    className="analytics-popularity-thumb"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                )}
                <div className="analytics-popularity-text">
                  <div className="analytics-popularity-name">{p.title}</div>
                  <div className="analytics-popularity-meta">
                    {getCategoryLabel(p.category)}
                  </div>
                </div>
              </div>
              
              <div className="analytics-popularity-clicks-wrapper">
                <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                  {p.clicks} klik
                </span>
                <div className="analytics-popularity-bar-bg">
                  <div className="analytics-popularity-bar-fill" style={{ width: `${clickPercent}%` }}></div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderShares = () => {
    if (!analytics) return null;
    
    const { deviceShare = { mobile: 0, desktop: 0 }, sourceShare = { direct: 0, social: 0, search: 0 } } = analytics;
    
    return (
      <div className="analytics-shares-list">
        <div className="analytics-share-group">
          <div className="analytics-share-header">
            <span className="analytics-share-label">Pembagian Perangkat</span>
            <span>Desktop vs Mobile</span>
          </div>
          <div className="analytics-share-bar-bg">
            <div 
              className="analytics-share-bar-segment" 
              style={{ width: `${deviceShare.desktop}%`, backgroundColor: 'var(--text-primary)' }}
              title={`Desktop: ${deviceShare.desktop}%`}
            ></div>
            <div 
              className="analytics-share-bar-segment" 
              style={{ width: `${deviceShare.mobile}%`, backgroundColor: 'var(--text-tertiary)' }}
              title={`Mobile: ${deviceShare.mobile}%`}
            ></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '0.25rem', color: 'var(--text-secondary)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Monitor size={10} /> Desktop: {deviceShare.desktop}%
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Smartphone size={10} /> Mobile: {deviceShare.mobile}%
            </span>
          </div>
        </div>

        <div className="analytics-share-group" style={{ marginTop: '1rem' }}>
          <div className="analytics-share-header">
            <span className="analytics-share-label">Sumber Kunjungan</span>
            <span>Metrik Sumber</span>
          </div>
          <div className="analytics-share-bar-bg">
            <div 
              className="analytics-share-bar-segment" 
              style={{ width: `${sourceShare.direct}%`, backgroundColor: 'var(--text-primary)' }}
              title={`Langsung (Direct): ${sourceShare.direct}%`}
            ></div>
            <div 
              className="analytics-share-bar-segment" 
              style={{ width: `${sourceShare.social}%`, backgroundColor: 'var(--text-secondary)' }}
              title={`Media Sosial: ${sourceShare.social}%`}
            ></div>
            <div 
              className="analytics-share-bar-segment" 
              style={{ width: `${sourceShare.search}%`, backgroundColor: 'var(--text-tertiary)' }}
              title={`Pencarian (Search): ${sourceShare.search}%`}
            ></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '0.25rem', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Globe size={10} /> Langsung: {sourceShare.direct}%
            </span>
            <span>Medsos: {sourceShare.social}%</span>
            <span>Pencarian: {sourceShare.search}%</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`admin-drawer ${isOpen ? 'open' : ''}`} data-lenis-prevent="true">
      {/* Root Header: Only shown on Login screen or Dashboard/Analytics screen */}
      {(!isAuthenticated || activeTab === 'manage' || activeTab === 'analytics') && (
        <div className="admin-drawer-header">
          <h3 className="admin-drawer-title" style={{ marginRight: '1rem' }}>
            <Lock size={18} />
            <span>Panel Admin</span>
          </h3>
          
          {isAuthenticated && (
            <div className="admin-tab-group">
              <button
                type="button"
                className={`admin-header-tab ${activeTab === 'manage' ? 'active' : ''}`}
                onClick={() => setActiveTab('manage')}
              >
                Kelola Karya
              </button>
              <button
                type="button"
                className={`admin-header-tab ${activeTab === 'analytics' ? 'active' : ''}`}
                onClick={() => setActiveTab('analytics')}
              >
                Analitik
              </button>
            </div>
          )}

          <button className="btn-icon" onClick={onClose} title="Tutup Panel Admin" style={{ marginLeft: 'auto' }}>
            <X size={18} />
          </button>
        </div>
      )}

      <div className="admin-drawer-content">
        {!isAuthenticated ? (
          /* Authentication Screen - Glassmorphic backdrop with centered card */
          <div className="admin-login-backdrop">
            <form onSubmit={handleLogin} className="admin-login-card">
              <div className="admin-login-lock">
                <Lock size={28} />
              </div>
              <div>
                <h4 style={{ fontSize: '1.35rem', marginBottom: '0.5rem', fontFamily: 'var(--font-serif)', fontWeight: '500' }}>
                  Akses Terbatas
                </h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {expectedPasscode
                    ? 'Masukkan passcode admin untuk mengunggah dan mengelola karya.'
                    : 'Panel Admin dinonaktifkan pada situs statis. Jalankan server dev lokal untuk mengelola karya.'}
                </p>
              </div>
              <input
                type="password"
                className="form-input"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Passcode Admin"
                style={{ width: '100%', textAlign: 'center', letterSpacing: passcode ? '0.25em' : 'normal' }}
                disabled={!expectedPasscode}
                required
              />
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={!expectedPasscode}>
                Masuk
              </button>
            </form>
          </div>
        ) : (
          /* Authenticated Dashboard / Editor View */
          <>
            {!import.meta.env.DEV && (
              <div style={{
                padding: '0.65rem 1rem',
                background: 'rgba(208, 58, 42, 0.12)',
                borderBottom: '1px solid var(--border-color)',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                textAlign: 'center'
              }}>
                Mode Hosting Statis: perubahan di sini hanya tersimpan di browser lokal ini, bukan ke file publik.
              </div>
            )}
            {/* 1. DASHBOARD VIEW (Kelola Karya) */}
            {activeTab === 'manage' && (
              <div className="admin-dashboard-container">
                <div className="admin-dashboard-header">
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: '400' }}>
                      Kelola Karya Anda
                    </h2>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      Pilih karya untuk diedit/dihapus, atau <strong>tahan & geser foto</strong> ke urutan teratas untuk mengatur posisi di website.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        handleCancelEdit(); // Clear forms
                        setActiveTab('add'); // Switch to editor
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                      <Plus size={16} />
                      <span>Buat Karya Baru</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleLogout}
                      style={{ color: 'var(--color-error)', borderColor: 'var(--color-error)' }}
                    >
                      Log Out
                    </button>
                  </div>
                </div>

                {projects.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '4rem 0', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                      Belum ada karya yang dipublikasikan.
                    </p>
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        handleCancelEdit();
                        setActiveTab('add');
                      }}
                    >
                      Mulai unggah karya pertama Anda
                    </button>
                  </div>
                ) : (
                  <div className="admin-dashboard-grid">
                    {projects.map((project, index) => (
                      <div 
                        key={project.id} 
                        className={`admin-dashboard-card ${draggedIndex === index ? 'dragging' : ''} ${dragOverIndex === index ? 'drag-over' : ''}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDragEnter={(e) => handleDragEnter(e, index)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, index)}
                        onDragEnd={handleDragEnd}
                      >
                        { (project.mediaType === 'video' || isVideoUrl(project.mediaUrl)) && !isYouTubeUrl(project.mediaUrl) ? (
                          <video
                            src={project.mediaUrl}
                            className="admin-dashboard-card-image"
                            muted
                            playsInline
                            style={{ objectFit: 'cover' }}
                          />
                        ) : (
                          <img
                            src={isYouTubeUrl(project.mediaUrl) ? getYouTubeThumbnail(project.mediaUrl) : project.mediaUrl}
                            alt={project.title}
                            className="admin-dashboard-card-image"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        )}
                        <div className="admin-dashboard-card-content">
                          <h4 className="admin-dashboard-card-title">{project.title}</h4>
                          <span className="admin-dashboard-card-meta">
                            {getCategoryLabel(project.category)}
                            {project.liveUrl && (
                              <span style={{
                                marginLeft: '0.5rem',
                                fontSize: '0.7rem',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '999px',
                                backgroundColor: 'rgba(208, 58, 42, 0.12)',
                                color: 'var(--accent-color)',
                                fontWeight: '600'
                              }}>
                                Live Web
                              </span>
                            )}
                          </span>
                          
                          <div className="admin-dashboard-card-actions">
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                              onClick={() => handleStartEdit(project)}
                            >
                              <Edit2 size={13} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--color-error)', borderColor: 'var(--color-error)' }}
                              onClick={() => handleDelete(project.id)}
                            >
                              <Trash2 size={13} />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 1b. ANALYTICS VIEW */}
            {activeTab === 'analytics' && analytics && (
              <div className="admin-dashboard-container" style={{ paddingBottom: '6rem' }}>
                <div className="admin-dashboard-header">
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: '400' }}>
                      Statistik Lokal (Dev / Browser)
                    </h2>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      Data interaksi tercatat lokal di browser / server dev ini (bukan analitik lintas pengunjung produksi).
                    </p>
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div className="analytics-grid">
                  <div className="analytics-card">
                    <div className="analytics-card-title">
                      <span>Total Kunjungan</span>
                      <TrendingUp size={14} style={{ color: 'var(--text-secondary)' }} />
                    </div>
                    <div className="analytics-card-value">
                      {(analytics.totalViews || 0).toLocaleString('id-ID')}
                    </div>
                    <div className="analytics-card-trend neutral">
                      <span>Sesi tercatat lokal</span>
                    </div>
                  </div>

                  <div className="analytics-card">
                    <div className="analytics-card-title">
                      <span>Klik Karya</span>
                      <TrendingUp size={14} style={{ color: 'var(--text-secondary)' }} />
                    </div>
                    <div className="analytics-card-value">
                      {(analytics.totalClicks || 0).toLocaleString('id-ID')}
                    </div>
                    <div className="analytics-card-trend neutral">
                      <span>Total buka detail karya</span>
                    </div>
                  </div>

                  <div className="analytics-card">
                    <div className="analytics-card-title">
                      <span>Rasio Interaksi (CTR)</span>
                      <TrendingUp size={14} style={{ color: 'var(--text-secondary)' }} />
                    </div>
                    <div className="analytics-card-value">
                      {analytics.totalViews > 0
                        ? `${((analytics.totalClicks / analytics.totalViews) * 100).toFixed(1)}%`
                        : '0.0%'}
                    </div>
                    <div className="analytics-card-trend neutral">
                      <span>Klik dibagi kunjungan</span>
                    </div>
                  </div>

                  <div className="analytics-card">
                    <div className="analytics-card-title">
                      <span>Kategori Terpopuler</span>
                      <TrendingUp size={14} style={{ color: 'var(--text-secondary)' }} />
                    </div>
                    <div className="analytics-card-value" style={{ fontSize: '1.25rem', height: '2rem', display: 'flex', alignItems: 'center', color: 'var(--text-primary)', fontWeight: '600' }}>
                      {(() => {
                        const cats = analytics.categoryViews || {};
                        let maxCat = '';
                        let maxVal = 0;
                        Object.keys(cats).forEach(c => {
                          if (c !== 'all' && cats[c] > maxVal) {
                            maxVal = cats[c];
                            maxCat = c;
                          }
                        });
                        return maxVal > 0 ? getCategoryLabel(maxCat) : 'Belum ada data';
                      })()}
                    </div>
                    <div className="analytics-card-trend neutral">
                      <span>Berdasarkan klik karya</span>
                    </div>
                  </div>
                </div>

                {/* 7-Day Trend SVG Graph */}
                <div className="analytics-chart-card">
                  <div className="analytics-chart-header">
                    <h3 className="analytics-chart-title">Aktivitas Kunjungan (7 Hari Terakhir)</h3>
                  </div>
                  <div className="analytics-chart-wrapper">
                    {renderSVGChart()}
                  </div>
                </div>

                {/* Popularity & Share Layout */}
                <div className="analytics-details-layout">
                  {/* Table of project popularity */}
                  <div className="analytics-detail-card">
                    <h3 className="analytics-detail-title">Popularitas Karya</h3>
                    {renderPopularityList()}
                  </div>

                  {/* Share graphs */}
                  <div className="analytics-detail-card">
                    <h3 className="analytics-detail-title">Sumber & Perangkat</h3>
                    {renderShares()}
                  </div>
                </div>
              </div>
            )}

            {/* 2. WYSIWYG PROJECT EDITOR (Tambah / Edit Karya) */}
            {activeTab === 'add' && (
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
                {/* Editor Header Bar */}
                <div className="admin-editor-header">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 1rem' }}
                    onClick={() => {
                      if (window.confirm('Batalkan pembuatan/pengeditan karya? Semua perubahan belum disimpan.')) {
                        handleCancelEdit();
                        setActiveTab('manage');
                      }
                    }}
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali ke Dashboard</span>
                  </button>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                    {editingProject ? `Edit Karya: ${title || 'Tanpa Judul'}` : 'Buat Karya Baru (Editor)'}
                  </h3>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        if (window.confirm('Batalkan dan buang perubahan?')) {
                          handleCancelEdit();
                          setActiveTab('manage');
                        }
                      }}
                      disabled={isSubmitting}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleSubmit}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Menyimpan...' : 'Simpan & Publikasikan'}
                    </button>
                  </div>
                </div>

                {/* Editor WYSIWYG Canvas */}
                <div className="admin-editor-canvas">
                  <div className="modal-container" style={{ margin: '3rem auto 6rem auto' }}>
                    {/* Inline Category Select */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="contact-label" style={{ fontSize: '0.75rem', marginBottom: '1.5rem', color: 'var(--text-tertiary)' }}>KATEGORI:</span>
                        <select
                          className="admin-inline-select"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                        >
                          <option value="photography">Fotografi</option>
                          <option value="videography">Videografi</option>
                          <option value="design">Desain Grafis</option>
                          <option value="uiux">UI/UX Design</option>
                          <option value="web">Website</option>
                          <option value="random">Random Pict</option>
                        </select>
                      </div>
                    </div>

                    {/* Inline Title Input */}
                    <input
                      type="text"
                      className="admin-inline-input admin-inline-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Masukkan Judul Karya..."
                    />

                    {/* Inline Metadata Section */}
                    <div className="modal-metadata" style={{ margin: '1.5rem 0 3rem 0' }}>
                      <div className="meta-item">
                        <div className="meta-item-title">
                          <User size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                          <span>Klien</span>
                        </div>
                        <input
                          type="text"
                          className="admin-inline-input"
                          style={{ fontSize: '0.95rem', fontWeight: '500' }}
                          value={client}
                          onChange={(e) => setClient(e.target.value)}
                          placeholder="Nama Klien (e.g. Personal)"
                        />
                      </div>
                      
                      <div className="meta-item">
                        <div className="meta-item-title">
                          <Calendar size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                          <span>Tanggal</span>
                        </div>
                        <input
                          type="text"
                          className="admin-inline-input"
                          style={{ fontSize: '0.95rem', fontWeight: '500' }}
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          placeholder="Bulan/Tahun (e.g. Juni 2026)"
                        />
                      </div>
                      
                      <div className="meta-item">
                        <div className="meta-item-title">
                          <Cpu size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                          <span>Software / Tools</span>
                        </div>
                        <input
                          type="text"
                          className="admin-inline-input"
                          style={{ fontSize: '0.95rem', fontWeight: '500' }}
                          value={tools}
                          onChange={(e) => setTools(e.target.value)}
                          placeholder="Figma, Photoshop (pisahkan koma)"
                        />
                      </div>
                    </div>

                    {/* Inline Main Media Section */}
                    <div>
                      <span className="contact-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Media Utama (Visual Cover) *</span>
                      
                      <input
                        id="editor-main-media-input"
                        type="file"
                        accept="image/*,video/*"
                        onChange={handleMediaChange}
                        style={{ display: 'none' }}
                      />

                      {mediaPreview ? (
                        <div className="admin-media-wrapper">
                          {mediaType === 'video' && !isYouTubeUrl(youtubeUrl) ? (
                            <video src={mediaPreview} controls muted playsInline style={{ width: '100%', display: 'block', maxHeight: '780px', objectFit: 'contain' }} />
                          ) : (
                            <img src={mediaPreview} alt="Media Utama" style={{ width: '100%', display: 'block', maxHeight: '780px', objectFit: 'contain' }} />
                          )}
                          
                          {/* Hover Actions for Main Media */}
                          <div className="admin-media-actions">
                            <button
                              type="button"
                              className="admin-media-action-btn"
                              onClick={() => document.getElementById('editor-main-media-input').click()}
                            >
                              <Upload size={14} />
                              <span>Ganti Media</span>
                            </button>
                            <button
                              type="button"
                              className="admin-media-action-btn"
                              style={{ color: 'var(--color-error)' }}
                              onClick={() => {
                                setMediaPreview('');
                                setMediaFile(null);
                              }}
                            >
                              <Trash2 size={14} />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label 
                          htmlFor="editor-main-media-input"
                          className={`editor-dropzone ${isDraggingMedia ? 'dragging' : ''}`}
                          onDragOver={handleMediaDragOver}
                          onDragEnter={handleMediaDragEnter}
                          onDragLeave={handleMediaDragLeave}
                          onDrop={handleMediaDrop}
                          style={isDraggingMedia ? { borderColor: 'var(--text-primary)', backgroundColor: 'var(--bg-tertiary)' } : {}}
                        >
                          <Upload size={32} style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }} />
                          <span style={{ fontSize: '1rem', fontWeight: '500' }}>
                            {isDraggingMedia ? 'Lepaskan media utama di sini...' : 'Klik atau seret media utama ke sini'}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
                            Mendukung format gambar & video (Maks 100MB)
                          </span>
                        </label>
                      )}

                      <div style={{ marginTop: '2rem', marginBottom: '2rem' }}>
                        <span className="contact-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Link Video YouTube (Opsional)</span>
                        <input
                          type="text"
                          className="admin-inline-input"
                          style={{ width: '100%', fontSize: '0.95rem' }}
                          value={youtubeUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setYoutubeUrl(val);
                            if (isYouTubeUrl(val)) {
                              const thumb = getYouTubeThumbnail(val);
                              setMediaPreview(thumb);
                              setMediaType('video');
                            } else if (!val && !mediaFile) {
                              setMediaPreview('');
                            }
                          }}
                          placeholder="Tempel link video YouTube di sini (e.g. https://www.youtube.com/watch?v=...)"
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '0.4rem', display: 'block', lineHeight: '1.4' }}>
                          Jika dimasukkan, sistem akan otomatis mengambil cover thumbnail dari YouTube dan memutar videonya di dalam modal detail karya secara penuh.
                        </span>
                      </div>

                      <div style={{ marginTop: '1.5rem', marginBottom: '2rem' }}>
                        <span className="contact-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                          <Globe size={13} />
                          <span>Link Website Live (Opsional — untuk Preview Interaktif)</span>
                        </span>
                        <input
                          type="url"
                          className="admin-inline-input"
                          style={{ width: '100%', fontSize: '0.95rem' }}
                          value={liveUrl}
                          onChange={(e) => setLiveUrl(e.target.value)}
                          placeholder="https://nama-project-anda.vercel.app"
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '0.4rem', display: 'block', lineHeight: '1.4' }}>
                          Jika diisi, klien dapat langsung mencoba preview interaktif website (mode Desktop & Mobile) di dalam modal detail karya, sekaligus tersedia tombol buka situs di tab baru.
                        </span>
                      </div>
                    </div>

                    {/* Inline Description Section */}
                    <div style={{ marginTop: '3rem' }}>
                      <span className="contact-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Cerita & Deskripsi Karya</span>
                      <textarea
                        className="admin-inline-input admin-inline-textarea"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Ceritakan tentang proses pembuatan, konsep desain, dan hasil dari karya ini secara detail..."
                      />
                    </div>

                    {/* Gallery Section */}
                    <div style={{ marginTop: '4rem', paddingTop: '2rem', borderTop: '1px solid var(--border-color)' }}>
                      <h4 style={{ 
                        fontFamily: 'var(--font-serif)', 
                        fontSize: '1.5rem', 
                        marginBottom: '0.5rem',
                        fontWeight: '400'
                      }}>
                        Galeri Tambahan
                      </h4>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                        Tambahkan gambar atau video detail pendukung untuk melengkapi studi kasus karya ini.
                      </p>

                      <input
                        id="editor-gallery-input"
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        onChange={handleGalleryChange}
                        style={{ display: 'none' }}
                      />

                      <label
                        htmlFor="editor-gallery-input"
                        className={`editor-gallery-dropzone ${isDraggingGallery ? 'dragging' : ''}`}
                        onDragOver={handleGalleryDragOver}
                        onDragEnter={handleGalleryDragEnter}
                        onDragLeave={handleGalleryDragLeave}
                        onDrop={handleGalleryDrop}
                        style={isDraggingGallery ? { borderColor: 'var(--text-primary)', backgroundColor: 'var(--bg-tertiary)' } : {}}
                      >
                        <Plus size={20} style={{ color: 'var(--text-secondary)' }} />
                        <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>
                          {isDraggingGallery ? 'Lepaskan file di sini...' : 'Klik atau seret file detail (gambar/video) ke sini'}
                        </span>
                      </label>

                      {galleryPreviews.length > 0 && (
                        <div className="modal-gallery">
                          {galleryPreviews.map((preview, index) => (
                            <div 
                              key={index} 
                              className={`modal-gallery-item ${preview.layout === 'half' ? 'split' : preview.layout === 'third' ? 'third' : ''}`}
                              style={{ 
                                position: 'relative', 
                                overflow: 'hidden', 
                                minHeight: '220px', 
                                backgroundColor: 'var(--bg-secondary)',
                                padding: preview.padding ? '1.5rem' : '0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: preview.padding ? 'fit-content' : '100%',
                                margin: preview.padding ? '0 auto' : '0',
                                maxWidth: '100%'
                              }}
                            >
                              {isVideoUrl(preview.url) ? (
                                <video 
                                  src={preview.url} 
                                  muted 
                                  playsInline 
                                  style={{ 
                                    width: '100%', 
                                    height: preview.padding ? 'auto' : '100%', 
                                    maxHeight: preview.padding ? '180px' : 'none',
                                    objectFit: preview.padding ? 'contain' : 'cover' 
                                  }} 
                                />
                              ) : (
                                <img 
                                  src={preview.url} 
                                  alt={`Gallery ${index}`} 
                                  style={{ 
                                    width: '100%', 
                                    height: preview.padding ? 'auto' : '100%', 
                                    maxHeight: preview.padding ? '180px' : 'none',
                                    objectFit: preview.padding ? 'contain' : 'cover' 
                                  }} 
                                />
                              )}

                              {/* WYSIWYG Control Overlay (Appears on Hover) */}
                              <div style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                background: 'rgba(0,0,0,0.5)',
                                opacity: 0,
                                transition: 'opacity 0.2s ease',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                padding: '0.75rem',
                                zIndex: 10
                              }}
                              className="editor-gallery-item-hover"
                              onMouseEnter={(e) => { e.currentTarget.style.opacity = 1; }}
                              onMouseLeave={(e) => { e.currentTarget.style.opacity = 0; }}
                              >
                                {/* Top bar: Badge & Delete */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <div style={{
                                    backgroundColor: 'rgba(0,0,0,0.85)',
                                    color: 'white',
                                    padding: '3px 8px',
                                    borderRadius: '4px',
                                    fontSize: '10px',
                                    fontWeight: '600',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em'
                                  }}>
                                    {preview.layout === 'half' ? 'Split (50%)' : preview.layout === 'third' ? '3-Kolom (33%)' : 'Penuh (100%)'}
                                    {preview.padding ? ' + Spasi' : ''}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveGalleryItem(index)}
                                    style={{
                                      backgroundColor: 'var(--color-error)',
                                      color: 'var(--color-hero-ink)',
                                      border: 'none',
                                      borderRadius: 'var(--radius-card)',
                                      width: '24px',
                                      height: '24px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      fontWeight: 'bold',
                                      fontSize: '14px'
                                    }}
                                    title="Hapus Media"
                                  >
                                    ×
                                  </button>
                                </div>

                                {/* Bottom controls bar */}
                                <div style={{ display: 'flex', gap: '0.5rem', alignSelf: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                                  <button
                                    type="button"
                                    disabled={index === 0}
                                    onClick={() => handleMoveGalleryItem(index, 'up')}
                                    style={{
                                      backgroundColor: 'var(--color-scrim-strong)',
                                      color: index === 0 ? 'var(--color-muted)' : 'var(--color-media-ink)',
                                      border: 'none',
                                      borderRadius: 'var(--radius-card)',
                                      padding: '0.4rem 0.85rem',
                                      fontSize: '12px',
                                      cursor: index === 0 ? 'not-allowed' : 'pointer'
                                    }}
                                  >
                                    Geser Kiri
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleGalleryLayout(index)}
                                    style={{
                                      backgroundColor: 'var(--color-scrim-strong)',
                                      color: 'var(--color-media-ink)',
                                      border: 'none',
                                      borderRadius: 'var(--radius-card)',
                                      padding: '0.4rem 0.85rem',
                                      fontSize: '12px',
                                      fontWeight: '600',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {preview.layout === 'half' ? 'Jadikan 3-Kolom' : preview.layout === 'third' ? 'Jadikan Penuh' : 'Jadikan Split'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleGalleryPadding(index)}
                                    style={{
                                      backgroundColor: 'var(--color-scrim-strong)',
                                      color: preview.padding ? 'var(--color-accent)' : 'var(--color-media-ink)',
                                      border: 'none',
                                      borderRadius: 'var(--radius-card)',
                                      padding: '0.4rem 0.85rem',
                                      fontSize: '12px',
                                      fontWeight: '600',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {preview.padding ? 'Tanpa Spasi' : 'Beri Spasi'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={index === galleryPreviews.length - 1}
                                    onClick={() => handleMoveGalleryItem(index, 'down')}
                                    style={{
                                      backgroundColor: 'var(--color-scrim-strong)',
                                      color: index === galleryPreviews.length - 1 ? 'var(--color-muted)' : 'var(--color-media-ink)',
                                      border: 'none',
                                      borderRadius: 'var(--radius-card)',
                                      padding: '0.4rem 0.85rem',
                                      fontSize: '12px',
                                      cursor: index === galleryPreviews.length - 1 ? 'not-allowed' : 'pointer'
                                    }}
                                  >
                                    Geser Kanan
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;
