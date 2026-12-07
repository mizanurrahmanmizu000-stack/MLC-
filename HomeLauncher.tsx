import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  Bell,
  Camera,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronRight,
  CloudUpload,
  Copy,
  Disc3,
  Download,
  Eye,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  LogOut,
  Mail,
  MoreVertical,
  Music2,
  Pencil,
  Plus,
  Ratio,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Square,
  Trash2,
  Type,
  Upload,
  User,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import {
  captureSafeDataUrl,
  estimateProjectSizeBytes,
  formatDurationMmSs,
  formatFileSizeMb,
  formatProjectDateTime,
  formatRelativeTime,
  inferProjectSourceTag,
} from '../data/homeStorage';
import { BUILTIN_SCENES } from '../data/presets';
import {
  EXPORT_FPS_STOPS,
  EXPORT_RESOLUTION_STOPS,
  isProResolution,
  NORMAL_WATERMARK_FREE_MAX_SEC,
  TEMPLATE_CATEGORIES,
  VIDEO_TEMPLATE_PRESETS,
  type AccountTier,
  type AudioFxState,
  type CommunityTemplateItem,
  type CreatorAccount,
  type DemoLoopId,
  type DemoLoopOption,
  type ExportFps,
  type ExportResolution,
  type HomeNavTabId,
  type InboxNotification,
  type NewProjectConfig,
  type ProjectSourceTag,
  type ProjectStorageSection,
  type RootToolTabId,
  type SavedStudioProject,
  type TemplateCategory,
  type TrashedStudioProject,
  type UserStudioPreferences,
  type VideoTemplatePreset,
  type VisualAspectRatio,
  type VisualStageState,
} from '../types/studio';
import {
  OfflineAssetsNotice,
  OfflineIndicator,
  OfflineRequiredNotice,
} from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeLauncherProps {
  activeTab: HomeNavTabId;
  onSelectTab: (tab: HomeNavTabId) => void;
  hasExistingWork: boolean;
  trackName: string;
  stage: VisualStageState;
  fx: AudioFxState;
  savedProjects: SavedStudioProject[];
  trashedProjects: TrashedStudioProject[];
  inboxItems: InboxNotification[];
  preferences: UserStudioPreferences;
  creatorAccount: CreatorAccount | null;
  accountTier: AccountTier;
  communityTemplates: CommunityTemplateItem[];
  onCreateNewProject: (config: NewProjectConfig) => void;
  onResumeProject: (initialRootTab?: RootToolTabId) => void;
  onOpenDemoLoop: (loopId: DemoLoopId) => void;
  onOpenTemplatePreset: (template: VideoTemplatePreset) => void;
  onUseCommunityTemplate: (templateId: string) => void;
  onPublishCommunityTemplate: (payload: {
    title: string;
    category: TemplateCategory;
    thumbnailSrc: string;
  }) => void;
  onDeleteCommunityTemplate: (templateId: string) => void;
  onSignInWithGmail: (payload: {
    email: string;
    displayName: string;
    bio: string;
  }) => void;
  onUpdateCreatorAccount: (patch: Partial<CreatorAccount>) => void;
  onSignOutAccount: () => void;
  onSaveCurrentProject: (customTitle?: string) => void;
  onLoadSavedProject: (projectId: string) => void;
  onExportSavedProject: (projectId: string) => void;
  onDuplicateSavedProject: (projectId: string) => void;
  onRenameSavedProject: (projectId: string, nextTitle: string) => void;
  onDeleteSavedProject: (projectId: string) => void;
  onRestoreTrashedProject: (projectId: string) => void;
  onDeleteTrashedPermanently: (projectId: string) => void;
  onEmptyTrash: () => void;
  onBatchDeleteSavedProjects: (projectIds: string[]) => void;
  onBatchDuplicateSavedProjects: (projectIds: string[]) => void;
  onBatchRestoreTrashedProjects: (projectIds: string[]) => void;
  onBatchDeleteTrashedPermanently: (projectIds: string[]) => void;
  onImportProjectMedia: (payload: {
    title: string;
    imageSrc: string;
    section: ProjectStorageSection;
    sourceTag: ProjectSourceTag;
    fileSizeBytes?: number;
  }) => void;
  isOnline: boolean;
  isCheckingNetwork: boolean;
  onRetryConnection: () => Promise<boolean>;
  onlineDemoLoops: DemoLoopOption[];
  assetsOnlineAvailable: boolean;
  assetsLoading: boolean;
  onRetryAssets: () => void;
  onMarkInboxRead: (id: string) => void;
  onMarkAllInboxRead: () => void;
  onDismissInboxItem: (id: string) => void;
  onUpdatePreferences: (patch: Partial<UserStudioPreferences>) => void;
}

const HOME_NAV_ITEMS: {
  id: HomeNavTabId;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { id: 'edit', label: 'Edit', Icon: Scissors },
  { id: 'templates', label: 'Templates', Icon: LayoutTemplate },
  { id: 'projects', label: 'Projects', Icon: FolderOpen },
  { id: 'inbox', label: 'Inbox', Icon: Bell },
  { id: 'me', label: 'Me', Icon: User },
];

type PreviewModalData =
  | { kind: 'community'; item: CommunityTemplateItem }
  | { kind: 'preset'; item: VideoTemplatePreset };

export const HomeLauncher: React.FC<HomeLauncherProps> = ({
  activeTab,
  onSelectTab,
  hasExistingWork,
  trackName,
  stage,
  fx,
  savedProjects,
  trashedProjects,
  inboxItems,
  preferences,
  creatorAccount,
  accountTier,
  communityTemplates,
  onCreateNewProject,
  onResumeProject,
  onOpenDemoLoop,
  onOpenTemplatePreset,
  onUseCommunityTemplate,
  onPublishCommunityTemplate,
  onDeleteCommunityTemplate,
  onSignInWithGmail,
  onUpdateCreatorAccount,
  onSignOutAccount,
  onSaveCurrentProject,
  onLoadSavedProject,
  onExportSavedProject,
  onDuplicateSavedProject,
  onRenameSavedProject,
  onDeleteSavedProject,
  onRestoreTrashedProject,
  onDeleteTrashedPermanently,
  onEmptyTrash,
  onBatchDeleteSavedProjects,
  onBatchDuplicateSavedProjects,
  onBatchRestoreTrashedProjects,
  onBatchDeleteTrashedPermanently,
  onImportProjectMedia,
  isOnline,
  isCheckingNetwork,
  onRetryConnection,
  onlineDemoLoops,
  assetsOnlineAvailable,
  assetsLoading,
  onRetryAssets,
  onMarkInboxRead,
  onMarkAllInboxRead,
  onDismissInboxItem,
  onUpdatePreferences,
}) => {
  // Templates tab filters & publish composer state
  const [templateFeedSource, setTemplateFeedSource] = useState<'all' | 'community' | 'presets'>('all');
  const [templateAspectFilter, setTemplateAspectFilter] = useState<'all' | VisualAspectRatio>('all');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<'all' | TemplateCategory>('all');
  const [showPublishComposer, setShowPublishComposer] = useState(false);
  const [publishTitle, setPublishTitle] = useState('');
  const [publishCategory, setPublishCategory] = useState<TemplateCategory>('Slowed + Reverb');
  const [publishThumbSrc, setPublishThumbSrc] = useState<string>(stage.imageSrc);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [previewModal, setPreviewModal] = useState<PreviewModalData | null>(null);
  const templateThumbInputRef = useRef<HTMLInputElement | null>(null);

  // Projects & Inbox tab state
  const [projectsSubTab, setProjectsSubTab] = useState<
    'local' | 'generated' | 'spaces' | 'gallery' | 'trash'
  >('local');
  const [projectFilterChip, setProjectFilterChip] = useState<
    'all' | 'video' | 'photo' | 'templates' | 'camera'
  >('all');
  const [projectSortMode, setProjectSortMode] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [projectSearchOpen, setProjectSearchOpen] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showProjectsOverflowMenu, setShowProjectsOverflowMenu] = useState(false);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);
  const [spaceSyncStatus, setSpaceSyncStatus] = useState<string | null>(null);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread'>('all');
  const [inboxSyncStatus, setInboxSyncStatus] = useState<string | null>(null);
  const [accountSyncStatus, setAccountSyncStatus] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const saveNoticeTimerRef = useRef<number | null>(null);
  const spaceUploadInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSectionRef = useRef<'spaces' | 'gallery'>('spaces');

  useEffect(() => {
    if (!openMenuProjectId && !showSortMenu && !showProjectsOverflowMenu) return;
    const closeMenus = () => {
      setOpenMenuProjectId(null);
      setShowSortMenu(false);
      setShowProjectsOverflowMenu(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenus();
    };
    window.addEventListener('click', closeMenus);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenus);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuProjectId, showSortMenu, showProjectsOverflowMenu]);

  // Me tab: Gmail sign-in & profile editing state
  const [authEmailDraft, setAuthEmailDraft] = useState('');
  const [authNameDraft, setAuthNameDraft] = useState('MLC Official');
  const [authBioDraft, setAuthBioDraft] = useState(
    'MLC Official · Visual Edits, Slowed + Reverb & Bilingual Reels'
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editNameDraft, setEditNameDraft] = useState(creatorAccount?.displayName || 'MLC Official');
  const [editHandleDraft, setEditHandleDraft] = useState(
    creatorAccount?.handle || '@mlc.official'
  );
  const [editBioDraft, setEditBioDraft] = useState(
    creatorAccount?.bio || 'MLC Official · Visual & Audio Studio'
  );
  const [profileSavedFlash, setProfileSavedFlash] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // New Project Setup Modal state
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjRatio, setNewProjRatio] = useState<VisualAspectRatio>(
    preferences.defaultAspectRatio || '16:9'
  );
  const [newProjRes, setNewProjRes] = useState<ExportResolution>(
    accountTier !== 'premium' && isProResolution(preferences.defaultResolution)
      ? '1080p'
      : preferences.defaultResolution || '1080p'
  );
  const [newProjFps, setNewProjFps] = useState<ExportFps>(preferences.defaultFps || 30);
  const [newProjWatermark, setNewProjWatermark] = useState(false);
  const [newProjResNotice, setNewProjResNotice] = useState<string | null>(null);

  const openNewProjectModal = () => {
    setNewProjTitle('');
    setNewProjRatio(preferences.defaultAspectRatio || '16:9');
    setNewProjRes(
      accountTier !== 'premium' && isProResolution(preferences.defaultResolution)
        ? '1080p'
        : preferences.defaultResolution || '1080p'
    );
    setNewProjFps(preferences.defaultFps || 30);
    setNewProjWatermark(false);
    setNewProjResNotice(null);
    setShowNewProjectModal(true);
  };

  useEffect(() => {
    if (!showNewProjectModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNewProjectModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNewProjectModal]);

  const unreadCount = useMemo(
    () => inboxItems.filter((item) => !item.read).length,
    [inboxItems]
  );

  const myPublishedTemplates = useMemo(() => {
    if (!creatorAccount) return [];
    const emailLower = creatorAccount.email.toLowerCase();
    return communityTemplates.filter(
      (t) => t.authorId === creatorAccount.id || t.authorEmail.toLowerCase() === emailLower
    );
  }, [communityTemplates, creatorAccount]);

  const myTemplateUsesTotal = useMemo(
    () => myPublishedTemplates.reduce((sum, t) => sum + (t.usesCount || 0), 0),
    [myPublishedTemplates]
  );

  const filteredCommunityTemplates = useMemo(() => {
    if (templateFeedSource === 'presets') return [];
    return communityTemplates.filter((t) => {
      if (templateAspectFilter !== 'all' && t.aspectRatio !== templateAspectFilter) return false;
      if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) return false;
      return true;
    });
  }, [communityTemplates, templateAspectFilter, templateCategoryFilter, templateFeedSource]);

  const filteredPresetTemplates = useMemo(() => {
    if (templateFeedSource === 'community') return [];
    if (templateCategoryFilter !== 'all') return [];
    if (templateAspectFilter === 'all') return VIDEO_TEMPLATE_PRESETS;
    return VIDEO_TEMPLATE_PRESETS.filter((t) => t.aspectRatio === templateAspectFilter);
  }, [templateAspectFilter, templateCategoryFilter, templateFeedSource]);

  const filteredInbox = useMemo(() => {
    if (inboxFilter === 'unread') return inboxItems.filter((i) => !i.read);
    return inboxItems;
  }, [inboxFilter, inboxItems]);

  const showProjectNotice = (msg: string) => {
    setSaveNotice(msg);
    if (saveNoticeTimerRef.current) {
      window.clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = window.setTimeout(() => {
      setSaveNotice(null);
      saveNoticeTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (saveNoticeTimerRef.current) {
        window.clearTimeout(saveNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    setAuthError((prev) =>
      prev?.includes('Internet connection required') ? null : prev
    );
    setPublishError((prev) =>
      prev?.includes('Internet connection required') ? null : prev
    );
    setPublishNotice((prev) =>
      prev?.includes('Internet connection required') ? null : prev
    );
  }, [isOnline]);

  const handleTriggerSaveProject = () => {
    onSaveCurrentProject();
    showProjectNotice('Saved current workspace to Projects.');
  };

  const handleProjectsMediaUpload = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const isImage = file.type.startsWith('image/');
      const safeThumb = isImage
        ? await captureSafeDataUrl(url, 640, 0.82)
        : BUILTIN_SCENES[0].src;
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').trim() || 'Uploaded Project';
      const targetSection = uploadTargetSectionRef.current;
      onImportProjectMedia({
        title: cleanTitle,
        imageSrc: safeThumb,
        section: targetSection,
        sourceTag: isImage ? 'photo' : 'video',
        fileSizeBytes: file.size,
      });
      showProjectNotice(
        `Added "${cleanTitle}" to ${targetSection === 'spaces' ? 'Spaces' : 'Gallery'}.`
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const recentExportItems = useMemo(
    () => inboxItems.filter((item) => item.kind === 'export'),
    [inboxItems]
  );

  const filteredSubTabProjects = useMemo(() => {
    const q = projectSearchQuery.trim().toLowerCase();
    const matchesSearch = (proj: SavedStudioProject) => {
      if (!q) return true;
      return (
        proj.title.toLowerCase().includes(q) ||
        proj.trackName.toLowerCase().includes(q) ||
        proj.stage.aspectRatio.toLowerCase().includes(q)
      );
    };
    const matchesChip = (proj: SavedStudioProject) => {
      if (projectFilterChip === 'all') return true;
      const tag = inferProjectSourceTag(proj);
      if (projectFilterChip === 'templates') return tag === 'template';
      return tag === projectFilterChip;
    };
    const sortList = <T extends SavedStudioProject>(list: T[], useDeletedAt = false): T[] => {
      const copy = [...list];
      copy.sort((a, b) => {
        if (projectSortMode === 'name') {
          return a.title.localeCompare(b.title);
        }
        const aTime =
          useDeletedAt && 'deletedAt' in a
            ? (a as unknown as TrashedStudioProject).deletedAt
            : a.updatedAt;
        const bTime =
          useDeletedAt && 'deletedAt' in b
            ? (b as unknown as TrashedStudioProject).deletedAt
            : b.updatedAt;
        return projectSortMode === 'oldest' ? aTime - bTime : bTime - aTime;
      });
      return copy;
    };

    if (projectsSubTab === 'trash') {
      return sortList(
        trashedProjects.filter((p) => matchesSearch(p) && matchesChip(p)),
        true
      );
    }

    let scoped = savedProjects;
    if (projectsSubTab === 'spaces') {
      scoped = savedProjects.filter((p) => p.storageSection === 'spaces');
    } else if (projectsSubTab === 'gallery') {
      scoped = savedProjects.filter(
        (p) =>
          p.storageSection === 'gallery' ||
          inferProjectSourceTag(p) === 'photo' ||
          inferProjectSourceTag(p) === 'camera'
      );
    } else if (projectsSubTab === 'generated') {
      scoped = savedProjects.filter(
        (p) =>
          p.storageSection === 'generated' || inferProjectSourceTag(p) === 'template'
      );
    }

    return sortList(scoped.filter((p) => matchesSearch(p) && matchesChip(p)));
  }, [
    projectFilterChip,
    projectSearchQuery,
    projectSortMode,
    projectsSubTab,
    savedProjects,
    trashedProjects,
  ]);

  const toggleProjectSelection = (id: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openPublishComposer = () => {
    setPublishError(null);
    if (!isOnline) {
      setPublishNotice(
        'Internet connection required for this feature. Your local projects remain saved.'
      );
      return;
    }
    const titleLayer = stage.textLayers.find((l) => l.id === 'title');
    setPublishTitle(
      titleLayer?.text?.trim() ||
        trackName.replace(/\s*\(Demo Loop\)$/i, '').trim() ||
        'My MLC Edit'
    );
    setPublishThumbSrc(stage.imageSrc);
    setShowPublishComposer(true);
  };

  const handleTemplateThumbUpload = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const safeDataUrl = await captureSafeDataUrl(url, 640, 0.82);
      setPublishThumbSrc(safeDataUrl);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setPublishError(
        'Internet connection required for this feature. Your local projects remain saved.'
      );
      return;
    }
    if (!creatorAccount) {
      setPublishError('Sign in with your Gmail address on the Me tab to publish.');
      return;
    }
    const cleanTitle = publishTitle.trim();
    if (cleanTitle.length < 2) {
      setPublishError('Please enter a template title (at least 2 characters).');
      return;
    }

    setPublishError(null);
    setIsPublishing(true);
    try {
      const safeThumb = await captureSafeDataUrl(publishThumbSrc || stage.imageSrc, 640, 0.82);
      onPublishCommunityTemplate({
        title: cleanTitle,
        category: publishCategory,
        thumbnailSrc: safeThumb,
      });
      setShowPublishComposer(false);
      setPublishNotice(`Published "${cleanTitle}" to Templates.`);
      window.setTimeout(() => setPublishNotice(null), 2800);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleGmailAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setAuthError(
        'Internet connection required for this feature. Your local projects remain saved.'
      );
      return;
    }
    const email = authEmailDraft.trim().toLowerCase();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailValid) {
      setAuthError('Enter a valid Gmail address (for example, yourname@gmail.com).');
      return;
    }
    if (!email.endsWith('@gmail.com') && !email.endsWith('@googlemail.com')) {
      setAuthError('Please sign in with a Gmail address (@gmail.com).');
      return;
    }

    setAuthError(null);
    onSignInWithGmail({
      email,
      displayName: authNameDraft.trim() || 'MLC Official',
      bio: authBioDraft.trim() || 'MLC Official · Visual & Audio Studio',
    });
  };

  const handleAvatarUpload = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const safeAvatar = await captureSafeDataUrl(url, 180, 0.84);
      onUpdateCreatorAccount({ avatarDataUrl: safeAvatar });
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleSaveProfileEdits = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editNameDraft.trim() || 'MLC Official';
    const rawHandle = editHandleDraft.trim() || '@mlc.official';
    const cleanHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const cleanBio = editBioDraft.trim() || 'MLC Official · Visual & Audio Studio';

    onUpdateCreatorAccount({
      displayName: cleanName,
      handle: cleanHandle,
      bio: cleanBio,
    });
    onUpdatePreferences({
      displayName: cleanName,
      channelHandle: cleanHandle,
    });
    setIsEditingProfile(false);
    setProfileSavedFlash(true);
    window.setTimeout(() => setProfileSavedFlash(false), 2200);
  };

  const avatarInitials = (creatorAccount?.displayName || 'MLC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-[#0D0C0B] text-[#F4EFEA] flex flex-col">
      {/* Hidden File Pickers for Template Thumbnail & Profile Avatar */}
      <input
        ref={templateThumbInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleTemplateThumbUpload(f);
          e.target.value = '';
        }}
      />
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleAvatarUpload(f);
          e.target.value = '';
        }}
      />
      <input
        ref={spaceUploadInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleProjectsMediaUpload(f);
          e.target.value = '';
        }}
      />

      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#11100E]/95 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <span className="font-display text-lg font-medium tracking-tight text-[#F4EFEA]">
              MLC
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {hasExistingWork && (
              <button
                type="button"
                onClick={() => onResumeProject()}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 whitespace-nowrap shrink-0"
              >
                <Film className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                <span>Open Studio</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <OfflineIndicator
        variant="banner"
        isOnline={isOnline}
        isChecking={isCheckingNetwork}
        onRetry={() => void onRetryConnection()}
      />

      {/* Main Scrollable Home Content */}
      <main
        className={`mx-auto w-full max-w-[1200px] flex-1 px-4 sm:px-6 pt-5 ${
          activeTab === 'projects' ? 'pb-36' : 'pb-24'
        }`}
      >
        {/* TAB 1: EDIT (Main New Project & Studio Launcher) */}
        {activeTab === 'edit' && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br from-[#191613] via-[#13110F] to-[#0E0D0C] p-5 sm:p-8 space-y-6">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-[#E59A4C] font-medium">
                    <Scissors className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>MLC Official Video &amp; Audio Studio</span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-4xl font-medium tracking-tight text-[#F4EFEA] text-balance">
                    Create edits, slowed audio &amp; multi-layer reels.
                  </h1>
                  <p className="text-sm text-[#A89F95] max-w-xl leading-relaxed">
                    Multi-track video &amp; waveform timelines, voice changer layers, English &amp; Bangla typography, filters, stickers, and offline export.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={openNewProjectModal}
                    className="flex h-12 min-w-[180px] flex-1 sm:flex-none items-center justify-center gap-2.5 rounded-xl bg-[#E59A4C] px-6 text-sm font-semibold text-[#110F0D] shadow-lg shadow-[#E59A4C]/15 transition-transform hover:bg-[#EEAA63] active:scale-[0.98] whitespace-nowrap"
                  >
                    <Plus className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
                    <span>New Project</span>
                  </button>

                  {hasExistingWork && (
                    <button
                      type="button"
                      onClick={() => onResumeProject()}
                      className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#1A1714] px-5 text-sm font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 hover:bg-[#221E1A] whitespace-nowrap"
                    >
                      <span>Continue Draft</span>
                      <ArrowRight className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Active Draft Preview Card */}
              <div className="lg:col-span-5 rounded-2xl border border-white/8 bg-[#151311] p-4 flex flex-col justify-between gap-4">
                <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/8 bg-[#0D0C0B]">
                  <img
                    src={stage.imageSrc}
                    alt={stage.imageLabel}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B]/90 via-black/25 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4EFEA] truncate">
                        {trackName}
                      </p>
                      <p className="text-[11px] text-[#A89F95] font-mono-tabular">
                        {stage.aspectRatio} · {stage.videoClips.length} clip
                        {stage.videoClips.length === 1 ? '' : 's'} · {stage.effectLayers.length} FX
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onResumeProject()}
                      className="flex h-10 min-w-[64px] items-center justify-center rounded-lg bg-[#F4EFEA] px-3 text-xs font-semibold text-[#110F0D] hover:bg-white whitespace-nowrap shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[#9E958B] px-1">
                  <span>Active workspace</span>
                  <span className="font-mono-tabular text-[#E59A4C]">{stage.imageLabel}</span>
                </div>
              </div>
            </section>

            {/* Quick Studio Shortcuts */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#F4EFEA]">Studio Shortcuts</h2>
                <button
                  type="button"
                  onClick={() => onSelectTab('templates')}
                  className="text-xs font-medium text-[#E59A4C] hover:underline whitespace-nowrap"
                >
                  Browse Templates
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => onResumeProject('audio')}
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-white/8 bg-[#151311] px-3.5 py-3 text-left transition-colors hover:border-[#E59A4C]/50 hover:bg-[#1B1815]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C]/12 text-[#E59A4C]">
                    <Music2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4EFEA] truncate">Audio Mix</p>
                    <p className="text-[11px] text-[#9E958B] truncate">Speed &amp; reverb</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onResumeProject('text')}
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-white/8 bg-[#151311] px-3.5 py-3 text-left transition-colors hover:border-[#E59A4C]/50 hover:bg-[#1B1815]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C]/12 text-[#E59A4C]">
                    <Type className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4EFEA] truncate">Text Layers</p>
                    <p className="text-[11px] text-[#9E958B] truncate">EN &amp; Bangla</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onResumeProject('effect')}
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-white/8 bg-[#151311] px-3.5 py-3 text-left transition-colors hover:border-[#E59A4C]/50 hover:bg-[#1B1815]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C]/12 text-[#E59A4C]">
                    <Wand2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4EFEA] truncate">Effects Hub</p>
                    <p className="text-[11px] text-[#9E958B] truncate">Voice &amp; visuals</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onResumeProject('aspect-ratio')}
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-white/8 bg-[#151311] px-3.5 py-3 text-left transition-colors hover:border-[#E59A4C]/50 hover:bg-[#1B1815]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C]/12 text-[#E59A4C]">
                    <Ratio className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4EFEA] truncate">Canvas Ratio</p>
                    <p className="text-[11px] text-[#9E958B] truncate">16:9 · 9:16 · 1:1</p>
                  </div>
                </button>
              </div>
            </section>

            {/* Starter Audio Loops (Online Sound Assets) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#F4EFEA]">Starter Audio Loops</h2>
                <span className="text-xs text-[#9E958B]">
                  {assetsOnlineAvailable ? 'Tap to open in editor' : 'Online sound pack'}
                </span>
              </div>

              {!assetsOnlineAvailable ? (
                assetsLoading ? (
                  <div className="rounded-xl border border-white/8 bg-[#151311] p-5 text-center text-xs text-[#9E958B]">
                    Loading online starter sound loops…
                  </div>
                ) : (
                  <OfflineAssetsNotice
                    title="Online Sound Loops Unavailable"
                    isLoading={assetsLoading}
                    onRetry={onRetryAssets}
                    secondaryAction={{
                      label: 'Open Local Projects',
                      onClick: () => onSelectTab('projects'),
                    }}
                  />
                )
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {onlineDemoLoops.map((loop) => (
                    <button
                      key={loop.id}
                      type="button"
                      onClick={() => onOpenDemoLoop(loop.id)}
                      className="flex min-h-[64px] items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#151311] p-4 text-left transition-colors hover:border-[#E59A4C]/50 hover:bg-[#1B1815]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C]/12 text-[#E59A4C]">
                          <Disc3 className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#F4EFEA]">
                            {loop.name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#9E958B]">
                            {loop.subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#9E958B] shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: TEMPLATES (Community Posting & Browsing) */}
        {activeTab === 'templates' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <h1 className="font-display text-2xl font-medium tracking-tight text-[#F4EFEA]">
                  Templates
                </h1>
                <p className="text-sm text-[#9E958B]">
                  Preview community &amp; preset setups, load exact layers into a New Project, or post your own edit.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {creatorAccount ? (
                  <button
                    type="button"
                    onClick={() =>
                      showPublishComposer
                        ? setShowPublishComposer(false)
                        : openPublishComposer()
                    }
                    className="flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] whitespace-nowrap shrink-0"
                  >
                    {showPublishComposer ? (
                      <>
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>Close Composer</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>Post Current Setup</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectTab('me')}
                    className="flex h-11 items-center gap-2 rounded-xl border border-[#E59A4C]/50 bg-[#1B1713] px-4 text-xs font-semibold text-[#E59A4C] transition-colors hover:bg-[#241E18] whitespace-nowrap shrink-0"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Sign in with Gmail to Post</span>
                  </button>
                )}
              </div>
            </div>

            {publishNotice && (
              <div className="rounded-xl border border-[#E59A4C]/40 bg-[#E59A4C]/12 px-4 py-2.5 text-xs font-medium text-[#F4EFEA]">
                {publishNotice}
              </div>
            )}

            {/* Publish Setup Composer (Signed-In Creators) */}
            {showPublishComposer && creatorAccount && (
              <form
                onSubmit={(e) => void handlePublishSubmit(e)}
                className="rounded-2xl border border-[#E59A4C]/35 bg-[#151311] p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#F4EFEA]">
                      Publish Studio Setup as Template
                    </h2>
                    <p className="text-xs text-[#9E958B] mt-0.5">
                      Posting as {creatorAccount.displayName} ({creatorAccount.handle})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPublishComposer(false)}
                    aria-label="Close publish form"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-[#9E958B] hover:text-[#F4EFEA]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  {/* Cover Thumbnail Preview & Picker */}
                  <div className="md:col-span-5 space-y-2.5">
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#0D0C0B]">
                      <img
                        src={publishThumbSrc}
                        alt="Template cover preview"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B]/85 via-transparent to-transparent" />
                      <p className="absolute bottom-2.5 left-3 right-3 text-[11px] font-mono-tabular text-[#E59A4C]">
                        {stage.aspectRatio} · {fx.speed.toFixed(2)}x · {stage.effectLayers.length} FX ·{' '}
                        {stage.textLayers.length} text layers
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => templateThumbInputRef.current?.click()}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55"
                      >
                        <Camera className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>Upload Cover</span>
                      </button>
                      {BUILTIN_SCENES.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setPublishThumbSrc(sc.src)}
                          className={`h-9 rounded-lg px-2.5 text-[11px] font-medium transition-colors ${
                            publishThumbSrc === sc.src
                              ? 'bg-[#E59A4C] text-[#110F0D] font-semibold'
                              : 'border border-white/10 bg-[#100E0D] text-[#9E958B] hover:text-[#F4EFEA]'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Metadata & Packaged Layer Summary */}
                  <div className="md:col-span-7 flex flex-col justify-between gap-3">
                    <div className="space-y-3">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#A89F95]">
                          Template Title
                        </span>
                        <input
                          type="text"
                          value={publishTitle}
                          onChange={(e) => setPublishTitle(e.target.value)}
                          placeholder="e.g. Midnight Amber Slowed Cut"
                          maxLength={60}
                          className="h-11 w-full rounded-xl border border-white/12 bg-[#0D0C0B] px-3.5 text-sm text-[#F4EFEA] focus:border-[#E59A4C]/60 focus:outline-none"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-[#A89F95]">
                          Category Tag
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {TEMPLATE_CATEGORIES.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setPublishCategory(cat)}
                              className={`h-9 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                                publishCategory === cat
                                  ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                                  : 'border border-white/10 bg-[#0D0C0B] text-[#A89F95] hover:text-[#F4EFEA]'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/8 bg-[#100E0D] px-3.5 py-2.5 text-xs text-[#9E958B]">
                        Includes: {stage.aspectRatio} canvas · {stage.colorTone} filter ·{' '}
                        {stage.motionMode} motion · {stage.effectLayers.length} FX layers ·{' '}
                        {fx.speed.toFixed(2)}x audio &amp; {Math.round(fx.reverbMix * 100)}% reverb
                      </div>

                      {publishError && (
                        <p className="text-xs text-rose-400 font-medium">{publishError}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowPublishComposer(false)}
                        className="h-11 rounded-xl border border-white/12 bg-[#1A1714] px-4 text-xs font-medium text-[#F4EFEA]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isPublishing}
                        className="flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] disabled:opacity-60"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isPublishing ? 'Publishing…' : 'Publish Template'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* Feed Filters: Source + Aspect Ratio + Category */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="tablist"
                  aria-label="Template feed source"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#151311] p-1 border border-white/8"
                >
                  {(
                    [
                      { id: 'all', label: 'All Feed' },
                      { id: 'community', label: `Community (${communityTemplates.length})` },
                      { id: 'presets', label: 'Built-In' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={templateFeedSource === item.id}
                      onClick={() => setTemplateFeedSource(item.id)}
                      className={`min-h-[38px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        templateFeedSource === item.id
                          ? 'bg-[#E59A4C] text-[#110F0D] font-semibold'
                          : 'text-[#A89F95] hover:text-[#F4EFEA]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div
                  role="tablist"
                  aria-label="Filter templates by aspect ratio"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#151311] p-1 border border-white/8 overflow-x-auto max-w-full"
                >
                  {(['all', '16:9', '9:16', '1:1', '4:5'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      role="tab"
                      aria-selected={templateAspectFilter === ratio}
                      onClick={() => setTemplateAspectFilter(ratio)}
                      className={`min-h-[38px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        templateAspectFilter === ratio
                          ? 'bg-[#E59A4C] text-[#110F0D] font-semibold'
                          : 'text-[#A89F95] hover:text-[#F4EFEA]'
                      }`}
                    >
                      {ratio === 'all' ? 'All Ratios' : ratio}
                    </button>
                  ))}
                </div>
              </div>

              {templateFeedSource !== 'presets' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => setTemplateCategoryFilter('all')}
                    className={`h-9 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      templateCategoryFilter === 'all'
                        ? 'bg-white/12 text-[#F4EFEA] border border-white/20'
                        : 'border border-white/8 bg-[#151311] text-[#9E958B] hover:text-[#F4EFEA]'
                    }`}
                  >
                    All Categories
                  </button>
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTemplateCategoryFilter(cat)}
                      className={`h-9 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        templateCategoryFilter === cat
                          ? 'bg-white/12 text-[#F4EFEA] border border-white/20'
                          : 'border border-white/8 bg-[#151311] text-[#9E958B] hover:text-[#F4EFEA]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Community & Preset Templates Grid */}
            {!isOnline && templateFeedSource === 'community' ? (
              <OfflineRequiredNotice
                title="Community Templates Require Internet"
                isChecking={isCheckingNetwork}
                onRetry={() => void onRetryConnection()}
                secondaryAction={{
                  label: 'View Built-In Offline Presets',
                  onClick: () => setTemplateFeedSource('presets'),
                }}
              />
            ) : (
              <div className="space-y-5">
                {!isOnline && templateFeedSource === 'all' && (
                  <OfflineRequiredNotice
                    title="Community Templates Offline"
                    isChecking={isCheckingNetwork}
                    onRetry={() => void onRetryConnection()}
                  />
                )}

                {(!isOnline && templateFeedSource === 'all'
                  ? filteredPresetTemplates.length === 0
                  : filteredCommunityTemplates.length === 0 &&
                    filteredPresetTemplates.length === 0) ? (
                  <div className="rounded-2xl border border-white/8 bg-[#151311] p-8 text-center space-y-3">
                    <LayoutTemplate className="h-7 w-7 text-[#9E958B] mx-auto" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[#F4EFEA]">
                      No templates match these filters
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setTemplateFeedSource('all');
                        setTemplateAspectFilter('all');
                        setTemplateCategoryFilter('all');
                      }}
                      className="inline-flex h-10 items-center rounded-lg border border-white/12 bg-[#1B1815] px-4 text-xs font-medium text-[#F4EFEA]"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {/* Community Posted Templates (Online Only) */}
                    {isOnline &&
                      filteredCommunityTemplates.map((tpl) => {
                        const isMine =
                          Boolean(creatorAccount) &&
                          (tpl.authorId === creatorAccount?.id ||
                            tpl.authorEmail.toLowerCase() === creatorAccount?.email.toLowerCase());
                        return (
                          <article
                            key={tpl.id}
                            className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/8 bg-[#151311]"
                          >
                            <div className="relative aspect-video w-full overflow-hidden bg-[#0D0C0B]">
                              <img
                                src={tpl.thumbnailSrc}
                                alt={tpl.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B] via-black/35 to-transparent" />
                              <div className="absolute bottom-3 left-3.5 right-3.5 space-y-0.5">
                                <p className="text-[11px] font-medium text-[#E59A4C] truncate">
                                  {tpl.category} · {tpl.aspectRatio} ·{' '}
                                  {tpl.stageSnapshot.effectLayers.length} FX
                                </p>
                                <h2 className="text-base font-semibold text-[#F4EFEA] truncate">
                                  {tpl.title}
                                </h2>
                              </div>
                            </div>

                            <div className="p-4 space-y-3">
                              <div className="space-y-1">
                                <p className="text-xs text-[#A89F95] truncate">{tpl.summaryText}</p>
                                <p className="text-[11px] text-[#9E958B] font-mono-tabular truncate">
                                  {tpl.authorName} · {tpl.authorHandle} ·{' '}
                                  {formatRelativeTime(tpl.createdAt)} · {tpl.usesCount} uses
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/6">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewModal({ kind: 'community', item: tpl })}
                                    className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                                    <span>Preview</span>
                                  </button>
                                  {isMine && (
                                    <button
                                      type="button"
                                      aria-label={`Delete template ${tpl.title}`}
                                      title="Delete my template"
                                      onClick={() => onDeleteCommunityTemplate(tpl.id)}
                                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#9E958B] hover:text-rose-400"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onUseCommunityTemplate(tpl.id)}
                                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] whitespace-nowrap"
                                >
                                  <span>Use Template</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}

                {/* Built-In Starter Presets */}
                {filteredPresetTemplates.map((tpl) => {
                  const scene =
                    BUILTIN_SCENES.find((s) => s.id === tpl.sceneId) || BUILTIN_SCENES[0];
                  return (
                    <article
                      key={tpl.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/8 bg-[#151311]"
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-[#0D0C0B]">
                        <img
                          src={scene.src}
                          alt={tpl.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B] via-black/30 to-transparent" />
                        <div className="absolute bottom-3 left-3.5 right-3.5 space-y-0.5">
                          <p className="text-[11px] text-[#E59A4C] font-mono-tabular truncate">
                            Studio Preset · {tpl.tags}
                          </p>
                          <h2 className="text-base font-semibold text-[#F4EFEA] truncate">
                            {tpl.title}
                          </h2>
                        </div>
                      </div>

                      <div className="p-4 space-y-3">
                        <div className="space-y-1">
                          <p className="text-xs text-[#A89F95] truncate">{tpl.subtitle}</p>
                          <p className="text-[11px] text-[#9E958B]">MLC Official Preset</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/6">
                          <button
                            type="button"
                            onClick={() => setPreviewModal({ kind: 'preset', item: tpl })}
                            className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                            <span>Preview</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenTemplatePreset(tpl)}
                            className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] whitespace-nowrap"
                          >
                            <span>Use Template</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PROJECTS (Mobile Project Management Screen) */}
        {activeTab === 'projects' && (
          <div className="space-y-4">
            {/* 1. Top Header Bar Inside Projects View */}
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4EFEA]">
                Projects
              </h1>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={projectSearchOpen ? 'Close search' : 'Search projects'}
                  aria-expanded={projectSearchOpen}
                  onClick={() => {
                    setProjectSearchOpen((open) => {
                      if (open) setProjectSearchQuery('');
                      return !open;
                    });
                    setShowSortMenu(false);
                    setShowProjectsOverflowMenu(false);
                  }}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                    projectSearchOpen || projectSearchQuery
                      ? 'bg-[#E59A4C]/15 text-[#E59A4C]'
                      : 'text-[#F4EFEA] hover:bg-white/6'
                  }`}
                >
                  <Search className="h-5 w-5" aria-hidden="true" />
                </button>

                {/* Sort Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Sort projects"
                    aria-expanded={showSortMenu}
                    aria-haspopup="menu"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSortMenu((v) => !v);
                      setShowProjectsOverflowMenu(false);
                      setOpenMenuProjectId(null);
                    }}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                      showSortMenu || projectSortMode !== 'newest'
                        ? 'bg-[#E59A4C]/15 text-[#E59A4C]'
                        : 'text-[#F4EFEA] hover:bg-white/6'
                    }`}
                  >
                    <ArrowUpDown className="h-5 w-5" aria-hidden="true" />
                  </button>

                  {showSortMenu && (
                    <div
                      role="menu"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-12 z-40 w-44 rounded-xl border border-white/12 bg-[#1A1714] p-1.5 shadow-2xl"
                    >
                      {(
                        [
                          { id: 'newest', label: 'Newest first' },
                          { id: 'oldest', label: 'Oldest first' },
                          { id: 'name', label: 'Name (A–Z)' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={projectSortMode === opt.id}
                          onClick={() => {
                            setProjectSortMode(opt.id);
                            setShowSortMenu(false);
                          }}
                          className="flex w-full min-h-[40px] items-center justify-between rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                        >
                          <span>{opt.label}</span>
                          {projectSortMode === opt.id && (
                            <Check className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Top-Right Overflow Menu (⋮) */}
                <div className="relative">
                  <button
                    type="button"
                    aria-label="More project actions"
                    aria-expanded={showProjectsOverflowMenu}
                    aria-haspopup="menu"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowProjectsOverflowMenu((v) => !v);
                      setShowSortMenu(false);
                      setOpenMenuProjectId(null);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-[#F4EFEA] hover:bg-white/6 transition-colors"
                  >
                    <MoreVertical className="h-5 w-5" aria-hidden="true" />
                  </button>

                  {showProjectsOverflowMenu && (
                    <div
                      role="menu"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-12 z-40 w-52 rounded-xl border border-white/12 bg-[#1A1714] p-1.5 shadow-2xl"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProjectsOverflowMenu(false);
                          handleTriggerSaveProject();
                        }}
                        className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                      >
                        <Check className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>Save workspace copy</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProjectsOverflowMenu(false);
                          if (!isOnline) {
                            setProjectsSubTab('spaces');
                            setIsSelectMode(false);
                            setSelectedProjectIds([]);
                            return;
                          }
                          uploadTargetSectionRef.current = 'spaces';
                          spaceUploadInputRef.current?.click();
                        }}
                        className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                      >
                        <CloudUpload className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>Upload to Space</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProjectsOverflowMenu(false);
                          setIsSelectMode((prev) => {
                            if (prev) setSelectedProjectIds([]);
                            return !prev;
                          });
                        }}
                        className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                      >
                        <CheckSquare className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>{isSelectMode ? 'Exit select mode' : 'Select projects'}</span>
                      </button>
                      <div className="my-1 border-t border-white/8" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProjectsOverflowMenu(false);
                          setProjectsSubTab('trash');
                          setIsSelectMode(false);
                          setSelectedProjectIds([]);
                        }}
                        className="flex w-full min-h-[40px] items-center justify-between rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Trash2 className="h-3.5 w-3.5 text-[#9E958B]" aria-hidden="true" />
                          <span>Open Trash</span>
                        </span>
                        <span className="text-[11px] font-mono-tabular text-[#9E958B]">
                          {trashedProjects.length}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Expandable Search Input */}
            {projectSearchOpen && (
              <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#151311] px-3 py-1">
                <Search className="h-4 w-4 text-[#9E958B] shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={projectSearchQuery}
                  onChange={(e) => setProjectSearchQuery(e.target.value)}
                  placeholder="Search projects by name, track, or ratio…"
                  aria-label="Search projects"
                  autoFocus
                  className="h-10 flex-1 bg-transparent text-sm text-[#F4EFEA] placeholder:text-[#7F776E] focus:outline-none"
                />
                {projectSearchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setProjectSearchQuery('')}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9E958B] hover:text-[#F4EFEA]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {/* 2. Horizontal Sub-Tabs with Active Underline Indicator */}
            <div
              role="tablist"
              aria-label="Project categories"
              className="flex items-center gap-1 overflow-x-auto border-b border-white/10 scrollbar-none"
            >
              {(
                [
                  { id: 'local', label: 'Local' },
                  { id: 'generated', label: 'Generated' },
                  { id: 'spaces', label: 'Spaces' },
                  { id: 'gallery', label: 'Gallery' },
                  {
                    id: 'trash',
                    label:
                      trashedProjects.length > 0
                        ? `Trash (${trashedProjects.length})`
                        : 'Trash',
                  },
                ] as const
              ).map((tab) => {
                const isActive = projectsSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setProjectsSubTab(tab.id);
                      setIsSelectMode(false);
                      setSelectedProjectIds([]);
                      setConfirmEmptyTrash(false);
                      setOpenMenuProjectId(null);
                      setRenamingId(null);
                    }}
                    className={`relative flex min-h-[44px] items-center px-3.5 text-sm transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'font-semibold text-[#F4EFEA]'
                        : 'font-medium text-[#9E958B] hover:text-[#F4EFEA]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-2.5 right-2.5 h-[2.5px] rounded-full bg-[#E59A4C]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* 3. Horizontally Scrollable Filter Chips */}
            <div
              role="group"
              aria-label="Filter projects by media type"
              className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'video', label: 'Video' },
                  { id: 'photo', label: 'Photo' },
                  { id: 'templates', label: 'Templates' },
                  { id: 'camera', label: 'Camera' },
                ] as const
              ).map((chip) => {
                const isSelected = projectFilterChip === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setProjectFilterChip(chip.id);
                      setSelectedProjectIds([]);
                    }}
                    className={`min-h-[38px] rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#F4EFEA] font-semibold text-[#110F0D]'
                        : 'border border-white/10 bg-[#151311] text-[#A89F95] hover:text-[#F4EFEA]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* Project Counter & Select Toggle Row */}
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs font-medium text-[#9E958B] font-mono-tabular">
                  {isSelectMode && selectedProjectIds.length > 0
                    ? `${selectedProjectIds.length} selected`
                    : `${filteredSubTabProjects.length} ${
                        filteredSubTabProjects.length === 1 ? 'project' : 'projects'
                      }`}
                </span>
                {isSelectMode && filteredSubTabProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedProjectIds.length === filteredSubTabProjects.length) {
                        setSelectedProjectIds([]);
                      } else {
                        setSelectedProjectIds(filteredSubTabProjects.map((p) => p.id));
                      }
                    }}
                    className="text-xs font-semibold text-[#E59A4C] hover:underline whitespace-nowrap"
                  >
                    {selectedProjectIds.length === filteredSubTabProjects.length
                      ? 'Deselect all'
                      : 'Select all'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {projectsSubTab === 'trash' &&
                  trashedProjects.length > 0 &&
                  !isSelectMode &&
                  (confirmEmptyTrash ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmEmptyTrash(false)}
                        className="flex min-h-[36px] items-center rounded-lg border border-white/12 bg-[#1A1714] px-3 text-xs font-medium text-[#F4EFEA]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmEmptyTrash(false);
                          onEmptyTrash();
                          showProjectNotice('Trash emptied.');
                        }}
                        className="flex min-h-[36px] items-center gap-1 rounded-lg bg-rose-500 px-3 text-xs font-semibold text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Confirm Empty</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmEmptyTrash(true)}
                      className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Empty Trash</span>
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={() => {
                    setIsSelectMode((prev) => {
                      if (prev) setSelectedProjectIds([]);
                      return !prev;
                    });
                    setOpenMenuProjectId(null);
                  }}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    isSelectMode
                      ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                      : 'border border-white/10 bg-[#151311] text-[#F4EFEA] hover:border-[#E59A4C]/55'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isSelectMode ? 'Done' : 'Select'}</span>
                </button>
              </div>
            </div>

            {saveNotice && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-4 py-2.5 text-xs font-medium text-[#F4EFEA]">
                <span className="min-w-0 truncate">{saveNotice}</span>
                {projectsSubTab !== 'trash' &&
                  trashedProjects.length > 0 &&
                  saveNotice.includes('Trash') && (
                    <button
                      type="button"
                      onClick={() => {
                        setProjectsSubTab('trash');
                        setSaveNotice(null);
                      }}
                      className="shrink-0 font-semibold text-[#E59A4C] hover:underline whitespace-nowrap"
                    >
                      Open Trash
                    </button>
                  )}
                {projectsSubTab === 'trash' && saveNotice.includes('Restored') && (
                  <button
                    type="button"
                    onClick={() => {
                      setProjectsSubTab('local');
                      setSaveNotice(null);
                    }}
                    className="shrink-0 font-semibold text-[#E59A4C] hover:underline whitespace-nowrap"
                  >
                    View Local
                  </button>
                )}
              </div>
            )}

            {/* 4. Compact "Space" Card on Local Sub-Tab */}
            {projectsSubTab === 'local' && (
              <button
                type="button"
                onClick={() => {
                  setProjectsSubTab('spaces');
                  setIsSelectMode(false);
                  setSelectedProjectIds([]);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#151311] px-4 py-3.5 text-left transition-colors hover:border-[#E59A4C]/45 hover:bg-[#191613]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E59A4C]/14 text-[#E59A4C]">
                    <CloudUpload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4EFEA]">Space</p>
                    <p className="text-xs text-[#9E958B] truncate">
                      Upload and manage your projects
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[#9E958B] shrink-0" aria-hidden="true" />
              </button>
            )}

            {/* Category Upload / Action Banner for Spaces, Gallery & Generated */}
            {projectsSubTab === 'spaces' &&
              (!isOnline ? (
                <OfflineRequiredNotice
                  title="Spaces Cloud Upload & Sync"
                  isChecking={isCheckingNetwork}
                  onRetry={() => void onRetryConnection()}
                  secondaryAction={{
                    label: 'Go to Local Projects',
                    onClick: () => setProjectsSubTab('local'),
                  }}
                />
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/10 bg-[#151311] p-4">
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="text-sm font-semibold text-[#F4EFEA]">Project Spaces</h2>
                    <p className="text-xs text-[#9E958B]">
                      {spaceSyncStatus ||
                        'Upload videos or cover images to store and sync inside MLC Spaces.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void onRetryConnection().then((ok) => {
                          if (ok) {
                            setSpaceSyncStatus('Spaces synced cleanly.');
                            window.setTimeout(() => setSpaceSyncStatus(null), 2600);
                          }
                        });
                      }}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#1A1714] px-3.5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 text-[#E59A4C] ${isCheckingNetwork ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Sync</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        uploadTargetSectionRef.current = 'spaces';
                        spaceUploadInputRef.current?.click();
                      }}
                      className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>Upload Media</span>
                    </button>
                  </div>
                </div>
              ))}

            {projectsSubTab === 'gallery' && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/10 bg-[#151311] p-4">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="text-sm font-semibold text-[#F4EFEA]">Media Gallery</h2>
                  <p className="text-xs text-[#9E958B]">
                    Browse photos, camera captures, or import visuals directly from your device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    uploadTargetSectionRef.current = 'gallery';
                    spaceUploadInputRef.current?.click();
                  }}
                  className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap shrink-0"
                >
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Import from Gallery</span>
                </button>
              </div>
            )}

            {projectsSubTab === 'generated' && recentExportItems.length > 0 && (
              <div className="rounded-2xl border border-white/8 bg-[#151311] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-[#F4EFEA]">Recent Generated Exports</h2>
                  <span className="text-[11px] font-mono-tabular text-[#9E958B]">
                    {recentExportItems.length} rendered
                  </span>
                </div>
                <div className="divide-y divide-white/6">
                  {recentExportItems.slice(0, 3).map((exp) => (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F4EFEA] truncate">{exp.title}</p>
                        <p className="text-[11px] text-[#9E958B] truncate">{exp.body}</p>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[#9E958B] shrink-0">
                        {formatRelativeTime(exp.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sub-Tab Project Lists / Empty States */}
            {projectsSubTab === 'trash' ? (
              filteredSubTabProjects.length === 0 ? (
                <div className="rounded-2xl border border-white/8 bg-[#151311] px-6 py-12 text-center space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/6 text-[#9E958B]">
                    <Trash2 className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-[#F4EFEA]">
                      {trashedProjects.length === 0
                        ? 'Trash is empty'
                        : 'No matching trashed projects'}
                    </h2>
                    <p className="text-xs text-[#9E958B] max-w-sm mx-auto leading-relaxed">
                      {trashedProjects.length === 0
                        ? 'Deleted projects appear here so you can restore them anytime before permanently deleting them.'
                        : 'Try clearing your search or switching filter chips.'}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        if (trashedProjects.length > 0) {
                          setProjectSearchQuery('');
                          setProjectFilterChip('all');
                        } else {
                          setProjectsSubTab('local');
                        }
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-[#1A1714] px-5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55"
                    >
                      <FolderOpen className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
                      <span>
                        {trashedProjects.length > 0 ? 'Reset Filters' : 'Back to Local'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {(filteredSubTabProjects as TrashedStudioProject[]).map((proj) => {
                    const durationLabel = formatDurationMmSs(
                      proj.durationSec ??
                        proj.stage.videoClips.reduce((acc, clip) => acc + clip.durationSec, 0)
                    );
                    const fileSizeLabel = formatFileSizeMb(estimateProjectSizeBytes(proj));
                    const thumbSrc = proj.thumbnailSrc || proj.stage.imageSrc;
                    const isChecked = selectedProjectIds.includes(proj.id);

                    return (
                      <article
                        key={proj.id}
                        onClick={() => {
                          if (isSelectMode) toggleProjectSelection(proj.id);
                        }}
                        className={`rounded-2xl border bg-[#151311] p-3.5 space-y-3 transition-colors ${
                          isSelectMode ? 'cursor-pointer' : ''
                        } ${
                          isChecked ? 'border-[#E59A4C]' : 'border-white/8'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          {isSelectMode && (
                            <button
                              type="button"
                              aria-label={isChecked ? `Deselect ${proj.title}` : `Select ${proj.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleProjectSelection(proj.id);
                              }}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#E59A4C]"
                            >
                              {isChecked ? (
                                <CheckSquare className="h-5 w-5" aria-hidden="true" />
                              ) : (
                                <Square className="h-5 w-5 text-[#9E958B]" aria-hidden="true" />
                              )}
                            </button>
                          )}

                          {/* Thumbnail + Duration Badge */}
                          <div className="relative h-[68px] w-[104px] sm:h-[74px] sm:w-[118px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0D0C0B]">
                            <img
                              src={thumbSrc}
                              alt={proj.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover opacity-80"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-mono-tabular font-medium text-[#F4EFEA]">
                              {durationLabel}
                            </span>
                          </div>

                          {/* Title, Deleted Timestamp & Size/Duration */}
                          <div className="flex-1 min-w-0 space-y-1">
                            <h2 className="text-sm font-semibold text-[#F4EFEA] truncate">
                              {proj.title}
                            </h2>
                            <p className="text-xs text-rose-300/90 font-mono-tabular truncate">
                              Deleted {formatProjectDateTime(proj.deletedAt)}
                            </p>
                            <p className="text-[11px] text-[#7F776E] font-mono-tabular truncate">
                              {fileSizeLabel} · {durationLabel} · {proj.stage.aspectRatio}
                            </p>
                          </div>
                        </div>

                        {!isSelectMode && (
                          <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-white/6">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTrashedPermanently(proj.id);
                                showProjectNotice(`Permanently deleted "${proj.title}".`);
                              }}
                              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Delete Permanently</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onRestoreTrashedProject(proj.id);
                                showProjectNotice(`Restored "${proj.title}" to Local.`);
                              }}
                              className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] whitespace-nowrap"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Restore</span>
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )
            ) : filteredSubTabProjects.length === 0 ? (
              <div className="rounded-2xl border border-white/8 bg-[#151311] px-6 py-12 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E59A4C]/12 text-[#E59A4C]">
                  {projectsSubTab === 'generated' ? (
                    <Layers className="h-7 w-7" aria-hidden="true" />
                  ) : projectsSubTab === 'spaces' ? (
                    <CloudUpload className="h-7 w-7" aria-hidden="true" />
                  ) : projectsSubTab === 'gallery' ? (
                    <ImageIcon className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <FolderOpen className="h-7 w-7" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[#F4EFEA]">
                    {projectSearchQuery || projectFilterChip !== 'all'
                      ? 'No matching projects'
                      : projectsSubTab === 'spaces'
                        ? 'No uploaded projects in Spaces yet'
                        : projectsSubTab === 'gallery'
                          ? 'Your MLC Gallery is empty'
                          : projectsSubTab === 'generated'
                            ? 'No generated projects yet'
                            : 'No saved local projects yet'}
                  </h2>
                  <p className="text-xs text-[#9E958B] max-w-sm mx-auto leading-relaxed">
                    {projectSearchQuery || projectFilterChip !== 'all'
                      ? 'Try clearing your search query or selecting the All filter chip.'
                      : projectsSubTab === 'spaces'
                        ? 'Upload video clips or artwork into Spaces to organize and edit across sessions.'
                        : projectsSubTab === 'gallery'
                          ? 'Import photos or camera clips from your device gallery to start editing.'
                          : projectsSubTab === 'generated'
                            ? 'Open a template or start a new edit to generate mixes and visual exports.'
                            : 'Start editing a video or lo-fi mix and MLC will automatically save your progress here.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {projectSearchQuery || projectFilterChip !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProjectSearchQuery('');
                        setProjectFilterChip('all');
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-[#1A1714] px-5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55"
                    >
                      <span>Reset Filters</span>
                    </button>
                  ) : projectsSubTab === 'spaces' ? (
                    isOnline ? (
                      <button
                        type="button"
                        onClick={() => {
                          uploadTargetSectionRef.current = 'spaces';
                          spaceUploadInputRef.current?.click();
                        }}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] shadow-lg shadow-[#E59A4C]/15 hover:bg-[#EEAA63]"
                      >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>Upload to Space</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setProjectsSubTab('local')}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-[#1A1714] px-5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55"
                      >
                        <FolderOpen className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
                        <span>Back to Local Projects</span>
                      </button>
                    )
                  ) : projectsSubTab === 'gallery' ? (
                    <button
                      type="button"
                      onClick={() => {
                        uploadTargetSectionRef.current = 'gallery';
                        spaceUploadInputRef.current?.click();
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] shadow-lg shadow-[#E59A4C]/15 hover:bg-[#EEAA63]"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>Import from Gallery</span>
                    </button>
                  ) : projectsSubTab === 'generated' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectTab('templates')}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-[#1A1714] px-4 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55"
                      >
                        <LayoutTemplate className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
                        <span>Browse Templates</span>
                      </button>
                      <button
                        type="button"
                        onClick={openNewProjectModal}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] shadow-lg shadow-[#E59A4C]/15 hover:bg-[#EEAA63]"
                      >
                        <Plus className="h-4 w-4 stroke-[2.3]" aria-hidden="true" />
                        <span>Create Project</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={openNewProjectModal}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] shadow-lg shadow-[#E59A4C]/15 hover:bg-[#EEAA63]"
                    >
                      <Plus className="h-4 w-4 stroke-[2.3]" aria-hidden="true" />
                      <span>Create New Project</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredSubTabProjects.map((proj) => {
                  const isRenaming = renamingId === proj.id;
                  const isMenuOpen = openMenuProjectId === proj.id;
                  const isChecked = selectedProjectIds.includes(proj.id);
                  const durationLabel = formatDurationMmSs(
                    proj.durationSec ??
                      proj.stage.videoClips.reduce((acc, clip) => acc + clip.durationSec, 0)
                  );
                  const fileSizeLabel = formatFileSizeMb(estimateProjectSizeBytes(proj));
                  const thumbSrc = proj.thumbnailSrc || proj.stage.imageSrc;

                  return (
                    <article
                      key={proj.id}
                      className={`relative rounded-2xl border bg-[#151311] transition-colors hover:border-[#E59A4C]/45 ${
                        isChecked ? 'border-[#E59A4C]' : 'border-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-3 p-3 sm:p-3.5">
                        {isSelectMode && (
                          <button
                            type="button"
                            aria-label={isChecked ? `Deselect ${proj.title}` : `Select ${proj.title}`}
                            onClick={() => toggleProjectSelection(proj.id)}
                            className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-[#E59A4C]"
                          >
                            {isChecked ? (
                              <CheckSquare className="h-5 w-5" aria-hidden="true" />
                            ) : (
                              <Square className="h-5 w-5 text-[#9E958B]" aria-hidden="true" />
                            )}
                          </button>
                        )}

                        {/* Tappable Project Row Body */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            if (isSelectMode) {
                              toggleProjectSelection(proj.id);
                            } else if (!isRenaming) {
                              onLoadSavedProject(proj.id);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (isSelectMode) {
                                toggleProjectSelection(proj.id);
                              } else if (!isRenaming) {
                                onLoadSavedProject(proj.id);
                              }
                            }
                          }}
                          className="flex flex-1 min-w-0 items-center gap-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A4C] rounded-xl"
                        >
                          {/* Thumbnail Preview + Duration */}
                          <div className="relative h-[68px] w-[104px] sm:h-[74px] sm:w-[118px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0D0C0B]">
                            <img
                              src={thumbSrc}
                              alt={proj.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-mono-tabular font-medium text-[#F4EFEA]">
                              {durationLabel}
                            </span>
                          </div>

                          {/* Title, Last Modified Date/Time, File Size & Duration */}
                          <div className="flex-1 min-w-0 space-y-1">
                            {isRenaming ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const trimmed = renameDraft.trim();
                                  if (trimmed) {
                                    onRenameSavedProject(proj.id, trimmed);
                                  }
                                  setRenamingId(null);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5"
                              >
                                <input
                                  type="text"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  aria-label="Project title"
                                  autoFocus
                                  className="h-10 flex-1 min-w-0 rounded-lg border border-[#E59A4C]/60 bg-[#0D0C0B] px-2.5 text-xs text-[#F4EFEA] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  aria-label="Save name"
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C] text-[#110F0D]"
                                >
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel rename"
                                  onClick={() => setRenamingId(null)}
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-[#9E958B]"
                                >
                                  <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </form>
                            ) : (
                              <>
                                <h2 className="text-sm font-semibold text-[#F4EFEA] truncate">
                                  {proj.title}
                                </h2>
                                <p className="text-xs text-[#9E958B] font-mono-tabular truncate">
                                  {formatProjectDateTime(proj.updatedAt)}
                                </p>
                                <p className="text-[11px] text-[#7F776E] font-mono-tabular truncate">
                                  {fileSizeLabel} · {durationLabel}
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Three-Dot Menu Trigger (⋮) */}
                        {!isSelectMode && (
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              aria-label={`Project options for ${proj.title}`}
                              aria-expanded={isMenuOpen}
                              aria-haspopup="menu"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowSortMenu(false);
                                setShowProjectsOverflowMenu(false);
                                setOpenMenuProjectId((curr) =>
                                  curr === proj.id ? null : proj.id
                                );
                              }}
                              className="flex h-11 w-11 items-center justify-center rounded-xl text-[#9E958B] hover:bg-white/6 hover:text-[#F4EFEA] transition-colors"
                            >
                              <MoreVertical className="h-5 w-5" aria-hidden="true" />
                            </button>

                            {isMenuOpen && (
                              <div
                                role="menu"
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-12 z-30 w-48 rounded-xl border border-white/12 bg-[#1A1714] p-1.5 shadow-2xl"
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuProjectId(null);
                                    setRenamingId(proj.id);
                                    setRenameDraft(proj.title);
                                  }}
                                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                                  <span>Rename</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuProjectId(null);
                                    onDuplicateSavedProject(proj.id);
                                    showProjectNotice(`Duplicated "${proj.title}".`);
                                  }}
                                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                                >
                                  <Copy className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                                  <span>Duplicate</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuProjectId(null);
                                    onExportSavedProject(proj.id);
                                  }}
                                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-[#F4EFEA] hover:bg-white/8 text-left"
                                >
                                  <Download className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                                  <span>Export</span>
                                </button>
                                <div className="my-1 border-t border-white/8" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuProjectId(null);
                                    if (renamingId === proj.id) setRenamingId(null);
                                    onDeleteSavedProject(proj.id);
                                    showProjectNotice(`Moved "${proj.title}" to Trash.`);
                                  }}
                                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-rose-400 hover:bg-rose-500/10 text-left"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Delete to Trash</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Multi-Select Floating Action Bar */}
            {isSelectMode && selectedProjectIds.length > 0 && (
              <div className="fixed bottom-[76px] left-4 right-4 sm:left-auto sm:right-6 z-30 flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#1B1815]/95 p-2 shadow-2xl backdrop-blur-md">
                <span className="px-2.5 text-xs font-medium text-[#F4EFEA] font-mono-tabular whitespace-nowrap">
                  {selectedProjectIds.length} selected
                </span>
                <div className="flex items-center gap-2">
                  {projectsSubTab === 'trash' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const count = selectedProjectIds.length;
                          onBatchRestoreTrashedProjects(selectedProjectIds);
                          setSelectedProjectIds([]);
                          setIsSelectMode(false);
                          showProjectNotice(`Restored ${count} project${count === 1 ? '' : 's'}.`);
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-xl bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const count = selectedProjectIds.length;
                          onBatchDeleteTrashedPermanently(selectedProjectIds);
                          setSelectedProjectIds([]);
                          setIsSelectMode(false);
                          showProjectNotice(
                            `Permanently deleted ${count} project${count === 1 ? '' : 's'}.`
                          );
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete Permanently</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const count = selectedProjectIds.length;
                          onBatchDuplicateSavedProjects(selectedProjectIds);
                          setSelectedProjectIds([]);
                          setIsSelectMode(false);
                          showProjectNotice(
                            `Duplicated ${count} project${count === 1 ? '' : 's'}.`
                          );
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-[#141210] px-3.5 text-xs font-medium text-[#F4EFEA] whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const count = selectedProjectIds.length;
                          onBatchDeleteSavedProjects(selectedProjectIds);
                          setSelectedProjectIds([]);
                          setIsSelectMode(false);
                          showProjectNotice(
                            `Moved ${count} project${count === 1 ? '' : 's'} to Trash.`
                          );
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Floating "+ Create" Button Above Bottom Navigation Bar */}
            {!isSelectMode && (
              <button
                type="button"
                onClick={openNewProjectModal}
                className="fixed bottom-[76px] right-4 sm:right-6 z-30 flex h-12 items-center gap-1.5 rounded-2xl bg-[#E59A4C] px-5 text-sm font-semibold text-[#110F0D] shadow-xl shadow-black/50 transition-transform hover:bg-[#EEAA63] active:scale-[0.98] whitespace-nowrap"
              >
                <Plus className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
                <span>Create</span>
              </button>
            )}
          </div>
        )}

        {/* TAB 4: INBOX (Export Notifications, Updates & Tips) */}
        {activeTab === 'inbox' && (
          <div className="space-y-5 max-w-3xl">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h1 className="font-display text-2xl font-medium tracking-tight text-[#F4EFEA]">
                  Inbox
                </h1>
                <p className="text-sm text-[#9E958B]">
                  Export activity, studio updates, and editing workflow tips.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void onRetryConnection().then((ok) => {
                      if (ok) {
                        setInboxSyncStatus('Live studio updates checked · Up to date.');
                        window.setTimeout(() => setInboxSyncStatus(null), 2600);
                      } else {
                        setInboxSyncStatus(null);
                      }
                    });
                  }}
                  className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1A1714] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-[#E59A4C] ${isCheckingNetwork ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Check Updates</span>
                </button>

                <div className="inline-flex items-center gap-1 rounded-lg bg-[#151311] p-1 border border-white/8">
                  <button
                    type="button"
                    onClick={() => setInboxFilter('all')}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-medium whitespace-nowrap ${
                      inboxFilter === 'all'
                        ? 'bg-[#E59A4C] text-[#110F0D] font-semibold'
                        : 'text-[#A89F95]'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setInboxFilter('unread')}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-medium font-mono-tabular whitespace-nowrap ${
                      inboxFilter === 'unread'
                        ? 'bg-[#E59A4C] text-[#110F0D] font-semibold'
                        : 'text-[#A89F95]'
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllInboxRead}
                    className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1A1714] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>
            </div>

            {!isOnline && (
              <OfflineRequiredNotice
                title="Live Updates Offline"
                isChecking={isCheckingNetwork}
                onRetry={() => void onRetryConnection()}
              />
            )}

            {inboxSyncStatus && isOnline && (
              <div className="rounded-xl border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-4 py-2.5 text-xs font-medium text-[#F4EFEA]">
                {inboxSyncStatus}
              </div>
            )}

            {filteredInbox.length === 0 ? (
              <div className="rounded-2xl border border-white/8 bg-[#151311] p-8 text-center space-y-2">
                <Bell className="h-7 w-7 text-[#9E958B] mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#F4EFEA]">
                  {inboxFilter === 'unread' ? 'All caught up' : 'Inbox is empty'}
                </p>
                <p className="text-xs text-[#9E958B]">
                  Completed video or WAV exports and studio tips will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/8 rounded-2xl border border-white/8 bg-[#151311] overflow-hidden">
                {filteredInbox.map((item) => {
                  const kindLabel =
                    item.kind === 'export'
                      ? 'Export Complete'
                      : item.kind === 'update'
                        ? 'Studio Update'
                        : 'Workflow Tip';

                  return (
                    <div
                      key={item.id}
                      className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                        item.read ? 'bg-transparent' : 'bg-[#1B1814]'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9E958B]">
                          <span className="font-medium text-[#E59A4C]">{kindLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                          {!item.read && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#F4EFEA] font-medium">New</span>
                            </>
                          )}
                        </div>

                        <h2 className="text-sm font-semibold text-[#F4EFEA]">{item.title}</h2>
                        <p className="text-xs text-[#A89F95] leading-relaxed">{item.body}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => onMarkInboxRead(item.id)}
                            aria-label="Mark notification as read"
                            title="Mark read"
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#141210] text-[#E59A4C] hover:border-[#E59A4C]/55"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDismissInboxItem(item.id)}
                          aria-label="Dismiss notification"
                          title="Dismiss"
                          className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#141210] text-[#9E958B] hover:text-[#F4EFEA]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: ME (Creator Profile, Gmail Sign-In, Plan Status & Followers/Likes) */}
        {activeTab === 'me' && (
          <div className="space-y-6 max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h1 className="font-display text-2xl font-medium tracking-tight text-[#F4EFEA]">
                  Me
                </h1>
                <p className="text-sm text-[#9E958B]">
                  Gmail creator account, profile photo, followers &amp; likes, and active plan.
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  accountTier === 'premium'
                    ? 'border-[#E59A4C]/55 bg-[#E59A4C]/16 text-[#E59A4C]'
                    : 'border-white/12 bg-[#151311] text-[#D8D0C6]'
                }`}
              >
                <Award className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                <span>{accountTier === 'premium' ? 'Premium' : 'Normal'} Plan</span>
              </span>
            </div>

            {!creatorAccount ? (
              /* Signed-Out Gmail Account Sign-In / Create Account Card */
              <div className="space-y-4">
                {!isOnline && (
                  <OfflineRequiredNotice
                    title="Gmail Sign-In & Account Sync"
                    isChecking={isCheckingNetwork}
                    onRetry={() => void onRetryConnection()}
                    secondaryAction={{
                      label: 'Open Local Projects',
                      onClick: () => onSelectTab('projects'),
                    }}
                  />
                )}

                <form
                  onSubmit={handleGmailAuthSubmit}
                  className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#191613] via-[#151311] to-[#11100E] p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#E59A4C]/35 bg-[#E59A4C]/12 text-[#E59A4C]">
                      <Mail className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-[#F4EFEA]">
                          Sign in or create an MLC Creator Account
                        </h2>
                        <span className="rounded border border-white/12 bg-[#1B1815] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#D8D0C6]">
                          Normal
                        </span>
                      </div>
                      <p className="text-xs text-[#9E958B] leading-relaxed">
                        Connect your Gmail address to set your profile picture, track followers &amp; likes, and unlock Premium automatically on approved Gmail accounts.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label className="space-y-1.5 sm:col-span-2">
                      <span className="block text-xs font-medium text-[#A89F95]">
                        Gmail Address
                      </span>
                      <input
                        type="email"
                        required
                        value={authEmailDraft}
                        onChange={(e) => {
                          setAuthEmailDraft(e.target.value);
                          if (authError) setAuthError(null);
                        }}
                        placeholder="yourname@gmail.com"
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0D0C0B] px-3.5 text-sm text-[#F4EFEA] placeholder:text-[#6E675F] focus:border-[#E59A4C]/60 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="block text-xs font-medium text-[#A89F95]">
                        Channel / Display Name
                      </span>
                      <input
                        type="text"
                        value={authNameDraft}
                        onChange={(e) => setAuthNameDraft(e.target.value)}
                        placeholder="MLC Official"
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0D0C0B] px-3.5 text-sm text-[#F4EFEA] focus:border-[#E59A4C]/60 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="block text-xs font-medium text-[#A89F95]">
                        Creator Bio / Channel Info
                      </span>
                      <input
                        type="text"
                        value={authBioDraft}
                        onChange={(e) => setAuthBioDraft(e.target.value)}
                        placeholder="MLC Official · Visual & Audio Studio"
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0D0C0B] px-3.5 text-sm text-[#F4EFEA] focus:border-[#E59A4C]/60 focus:outline-none"
                      />
                    </label>
                  </div>

                  {authError && (
                    <p role="alert" className="text-xs font-medium text-rose-400">
                      {authError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-[#9E958B]">
                      {isOnline
                        ? 'Online · Gmail sign-in & community sync ready'
                        : 'Offline · Local studio defaults below stay active'}
                    </span>
                    <button
                      type="submit"
                      className="flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] whitespace-nowrap"
                    >
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Continue with Gmail</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* Signed-In CapCut-Style Creator Profile & Published Templates */
              <div className="space-y-5">
                <section className="rounded-2xl border border-white/10 bg-[#151311] p-5 space-y-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative shrink-0">
                        {creatorAccount.avatarDataUrl ? (
                          <img
                            src={creatorAccount.avatarDataUrl}
                            alt={creatorAccount.displayName}
                            referrerPolicy="no-referrer"
                            className="h-16 w-16 rounded-full object-cover border border-[#E59A4C]/45"
                          />
                        ) : (
                          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#E59A4C]/45 bg-[#E59A4C]/15 font-display text-xl font-semibold text-[#E59A4C]">
                            {avatarInitials || 'MLC'}
                          </div>
                        )}
                        <button
                          type="button"
                          aria-label="Change profile avatar"
                          title="Upload profile photo"
                          onClick={() => avatarInputRef.current?.click()}
                          className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#151311] bg-[#E59A4C] text-[#110F0D] shadow"
                        >
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-semibold text-[#F4EFEA] truncate">
                            {creatorAccount.displayName}
                          </h2>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                              accountTier === 'premium'
                                ? 'border-[#E59A4C]/55 bg-[#E59A4C]/18 text-[#E59A4C]'
                                : 'border-white/15 bg-[#1B1815] text-[#D8D0C6]'
                            }`}
                          >
                            {accountTier === 'premium' ? 'Premium' : 'Normal'}
                          </span>
                          <span className="text-xs font-medium text-[#E59A4C]">
                            {creatorAccount.handle}
                          </span>
                        </div>
                        <p className="text-xs text-[#9E958B] font-mono-tabular truncate">
                          {creatorAccount.email}
                        </p>
                        <p className="text-xs text-[#C7BEB4] leading-relaxed">
                          {creatorAccount.bio}
                        </p>
                        <p className="text-[11px] text-[#9E958B]">
                          {accountTier === 'premium'
                            ? 'Premium unlocked: No MLC watermark at any duration · PRO effects, transitions, speed curves & 2K/4K export'
                            : `Normal tier: Watermark-free ≤${NORMAL_WATERMARK_FREE_MAX_SEC}s · MLC watermark >${NORMAL_WATERMARK_FREE_MAX_SEC}s · Up to 1080p export`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                      >
                        <Camera className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>Upload Photo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          void onRetryConnection().then((ok) => {
                            if (ok) {
                              setAccountSyncStatus('Account synced cleanly.');
                              window.setTimeout(() => setAccountSyncStatus(null), 2600);
                            } else {
                              setAccountSyncStatus(null);
                            }
                          });
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 text-[#E59A4C] ${isCheckingNetwork ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Sync Account</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditNameDraft(creatorAccount.displayName);
                          setEditHandleDraft(creatorAccount.handle);
                          setEditBioDraft(creatorAccount.bio);
                          setIsEditingProfile((v) => !v);
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                        <span>{isEditingProfile ? 'Cancel Edit' : 'Edit Profile'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={onSignOutAccount}
                        className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#A89F95] hover:text-rose-300 whitespace-nowrap"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>

                  {!isOnline && (
                    <OfflineRequiredNotice
                      title="Account Sync Offline"
                      isChecking={isCheckingNetwork}
                      onRetry={() => void onRetryConnection()}
                    />
                  )}

                  {accountSyncStatus && isOnline && (
                    <p className="text-xs font-medium text-[#E59A4C]">{accountSyncStatus}</p>
                  )}

                  {profileSavedFlash && (
                    <p className="text-xs font-medium text-[#E59A4C]">
                      Creator profile updated.
                    </p>
                  )}

                  {/* Stats Strip: Followers, Following, Likes */}
                  <div className="grid grid-cols-3 divide-x divide-white/8 rounded-xl border border-white/8 bg-[#100E0D] py-3 text-center">
                    <div className="px-2">
                      <p className="text-lg font-semibold text-[#F4EFEA] font-mono-tabular">
                        {creatorAccount.followersCount ?? 0}
                      </p>
                      <p className="text-[11px] text-[#9E958B]">Followers</p>
                    </div>
                    <div className="px-2">
                      <p className="text-lg font-semibold text-[#F4EFEA] font-mono-tabular">
                        {creatorAccount.followingCount ?? 0}
                      </p>
                      <p className="text-[11px] text-[#9E958B]">Following</p>
                    </div>
                    <div className="px-2">
                      <p className="text-lg font-semibold text-[#E59A4C] font-mono-tabular">
                        {(creatorAccount.likesCount ?? 0) + myTemplateUsesTotal}
                      </p>
                      <p className="text-[11px] text-[#9E958B]">Likes</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9E958B]">
                    <button
                      type="button"
                      onClick={() => onSelectTab('projects')}
                      className="hover:text-[#F4EFEA] transition-colors font-mono-tabular"
                    >
                      {savedProjects.length} Saved Projects
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTab('templates')}
                      className="hover:text-[#F4EFEA] transition-colors font-mono-tabular"
                    >
                      {myPublishedTemplates.length} Published Templates · {myTemplateUsesTotal} Uses
                    </button>
                  </div>

                  {/* Inline Edit Profile Form */}
                  {isEditingProfile && (
                    <form
                      onSubmit={handleSaveProfileEdits}
                      className="space-y-3 rounded-xl border border-white/10 bg-[#100E0D] p-4"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-[#A89F95]">
                            Display Name
                          </span>
                          <input
                            type="text"
                            value={editNameDraft}
                            onChange={(e) => setEditNameDraft(e.target.value)}
                            className="h-10 w-full rounded-lg border border-white/12 bg-[#161412] px-3 text-sm text-[#F4EFEA] focus:border-[#E59A4C]/60 focus:outline-none"
                          />
                        </label>
                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-[#A89F95]">
                            Channel Handle
                          </span>
                          <input
                            type="text"
                            value={editHandleDraft}
                            onChange={(e) => setEditHandleDraft(e.target.value)}
                            className="h-10 w-full rounded-lg border border-white/12 bg-[#161412] px-3 text-sm text-[#F4EFEA] focus:border-[#E59A4C]/60 focus:outline-none"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#A89F95]">
                          Creator Bio / Channel Info
                        </span>
                        <textarea
                          rows={2}
                          value={editBioDraft}
                          onChange={(e) => setEditBioDraft(e.target.value)}
                          className="w-full rounded-lg border border-white/12 bg-[#161412] px-3 py-2 text-sm text-[#F4EFEA] focus:border-[#E59A4C]/60 focus:outline-none"
                        />
                      </label>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(false)}
                          className="h-10 rounded-lg border border-white/12 px-3.5 text-xs font-medium text-[#A89F95]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex h-10 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Save Changes</span>
                        </button>
                      </div>
                    </form>
                  )}
                </section>

                {/* Published Templates List on Profile */}
                <section className="rounded-2xl border border-white/8 bg-[#151311] p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F4EFEA]">
                        My Published Templates
                      </h2>
                      <p className="text-xs text-[#9E958B] mt-0.5">
                        Templates posted under {creatorAccount.handle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab('templates');
                        openPublishComposer();
                      }}
                      className="flex h-10 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Post Template</span>
                    </button>
                  </div>

                  {myPublishedTemplates.length === 0 ? (
                    <div className="rounded-xl border border-white/6 bg-[#100E0D] p-5 text-center space-y-2">
                      <p className="text-xs font-medium text-[#F4EFEA]">
                        You haven&apos;t posted any templates yet
                      </p>
                      <p className="text-xs text-[#9E958B]">
                        Publish your current timeline effects, color grade, and audio mix so others can load it into a New Project.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/8 rounded-xl border border-white/8 bg-[#100E0D] overflow-hidden">
                      {myPublishedTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={tpl.thumbnailSrc}
                              alt={tpl.title}
                              referrerPolicy="no-referrer"
                              className="h-12 w-20 shrink-0 rounded-lg object-cover border border-white/10"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#F4EFEA] truncate">
                                {tpl.title}
                              </p>
                              <p className="text-[11px] text-[#9E958B] font-mono-tabular truncate">
                                {tpl.category} · {tpl.aspectRatio} · {tpl.usesCount} uses
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUseCommunityTemplate(tpl.id)}
                              className="flex h-10 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3 text-xs font-semibold text-[#110F0D] whitespace-nowrap"
                            >
                              <span>Use</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${tpl.title}`}
                              onClick={() => onDeleteCommunityTemplate(tpl.id)}
                              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#151311] text-[#9E958B] hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* App Info & Offline Install */}
            <section className="rounded-2xl border border-white/8 bg-[#151311] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4EFEA]">
                    MLC Official Studio App
                  </h2>
                  <p className="text-xs text-[#9E958B] mt-0.5">
                    Standalone PWA · {savedProjects.length} saved drafts ·{' '}
                    {communityTemplates.length} templates
                  </p>
                </div>
                <PWAInstallButton />
              </div>
            </section>
          </div>
        )}
      </main>

      {/* New Project Creation Setup Modal */}
      {showNewProjectModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="New project setup"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewProjectModal(false);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setShowNewProjectModal(false);
              onCreateNewProject({
                title: newProjTitle.trim(),
                aspectRatio: newProjRatio,
                resolution: newProjRes,
                fps: newProjFps,
                includeWatermark: accountTier === 'premium' ? false : newProjWatermark,
              });
            }}
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/12 bg-[#151311] p-5 sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-medium text-[#F4EFEA]">
                  New Project
                </h2>
                <p className="mt-0.5 text-xs text-[#9E958B]">
                  Choose aspect ratio, resolution, frame rate, and watermark before editing.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close new project setup"
                onClick={() => setShowNewProjectModal(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#9E958B] hover:text-[#F4EFEA]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#A89F95]">
                Project Name (optional)
              </span>
              <input
                type="text"
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                placeholder="My MLC Edit"
                maxLength={60}
                className="h-11 w-full rounded-xl border border-white/12 bg-[#0D0C0B] px-3.5 text-sm text-[#F4EFEA] placeholder:text-[#6E675F] focus:border-[#E59A4C]/60 focus:outline-none"
              />
            </label>

            <div className="space-y-4">
              {/* Aspect Ratio */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#A89F95]">Aspect Ratio</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['16:9', '9:16', '1:1', '4:5'] as VisualAspectRatio[]).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setNewProjRatio(ratio)}
                      className={`h-10 rounded-xl text-xs font-mono-tabular transition-colors ${
                        newProjRatio === ratio
                          ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                          : 'border border-white/10 bg-[#0D0C0B] text-[#A89F95] hover:text-[#F4EFEA]'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#A89F95]">Resolution</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {EXPORT_RESOLUTION_STOPS.map((res) => {
                    const isPro = isProResolution(res);
                    return (
                      <button
                        key={res}
                        type="button"
                        onClick={() => {
                          setNewProjRes(res);
                          if (isPro && accountTier !== 'premium') {
                            setNewProjResNotice(
                              `${res.toUpperCase()} PRO selected — available in preview; Premium required to export (up to 1080p free).`
                            );
                          } else {
                            setNewProjResNotice(null);
                          }
                        }}
                        className={`flex h-10 flex-col items-center justify-center rounded-xl text-xs font-mono-tabular leading-none transition-colors ${
                          newProjRes === res
                            ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                            : 'border border-white/10 bg-[#0D0C0B] text-[#A89F95] hover:text-[#F4EFEA]'
                        }`}
                      >
                        <span>{res}</span>
                        {isPro && (
                          <span
                            className={`text-[8px] font-sans font-bold uppercase ${
                              newProjRes === res ? 'text-[#110F0D]' : 'text-[#E59A4C]'
                            }`}
                          >
                            PRO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {newProjResNotice && (
                  <p className="rounded-lg border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-3 py-2 text-[11px] text-[#F4EFEA]">
                    {newProjResNotice}
                  </p>
                )}
              </div>

              {/* Frame Rate */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#A89F95]">Frame Rate</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {EXPORT_FPS_STOPS.map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => setNewProjFps(fps)}
                      className={`h-10 rounded-xl text-xs font-mono-tabular transition-colors ${
                        newProjFps === fps
                          ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                          : 'border border-white/10 bg-[#0D0C0B] text-[#A89F95] hover:text-[#F4EFEA]'
                      }`}
                    >
                      {fps}fps
                    </button>
                  ))}
                </div>
              </div>

              {/* Watermark Setting */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-[#100E0D] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4EFEA]">MLC Corner Watermark</p>
                  <p className="text-[11px] text-[#9E958B] mt-0.5 leading-snug">
                    {accountTier === 'premium'
                      ? 'Premium account: Always Off for all project lengths.'
                      : `Normal account: Off for ≤${NORMAL_WATERMARK_FREE_MAX_SEC}s edits; enabled automatically if duration exceeds ${NORMAL_WATERMARK_FREE_MAX_SEC}s.`}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={accountTier === 'premium'}
                  aria-checked={accountTier === 'premium' ? false : newProjWatermark}
                  onClick={() => setNewProjWatermark((v) => !v)}
                  className={`h-9 min-w-[64px] shrink-0 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    accountTier !== 'premium' && newProjWatermark
                      ? 'bg-[#E59A4C] text-[#110F0D]'
                      : 'border border-white/12 bg-[#161412] text-[#9E958B]'
                  }`}
                >
                  {accountTier === 'premium' ? 'Off' : newProjWatermark ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/8">
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="h-11 rounded-xl border border-white/12 px-4 text-xs font-medium text-[#F4EFEA]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create &amp; Edit</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Template Preview Modal / Bottom Sheet */}
      {previewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Template preview"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/12 bg-[#151311] overflow-hidden shadow-2xl">
            <div className="relative aspect-video w-full bg-[#0D0C0B]">
              <img
                src={
                  previewModal.kind === 'community'
                    ? previewModal.item.thumbnailSrc
                    : (
                        BUILTIN_SCENES.find((s) => s.id === previewModal.item.sceneId) ||
                        BUILTIN_SCENES[0]
                      ).src
                }
                alt={previewModal.item.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151311] via-black/25 to-transparent" />
              <button
                type="button"
                aria-label="Close template preview"
                onClick={() => setPreviewModal(null)}
                className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-[#F4EFEA] hover:bg-black/80"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {previewModal.kind === 'community' ? (
                <>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#E59A4C]">
                      {previewModal.item.category} · {previewModal.item.aspectRatio}
                    </p>
                    <h2 className="font-display text-xl font-medium text-[#F4EFEA]">
                      {previewModal.item.title}
                    </h2>
                    <p className="text-xs text-[#9E958B]">
                      By {previewModal.item.authorName} ({previewModal.item.authorHandle}) ·{' '}
                      {previewModal.item.usesCount} uses
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/8 bg-[#100E0D] p-3.5 space-y-2 text-xs text-[#C7BEB4]">
                    <p className="font-semibold text-[#F4EFEA]">Included Layers &amp; Settings</p>
                    <p>
                      Visual: {previewModal.item.stageSnapshot.colorTone} grade ·{' '}
                      {previewModal.item.stageSnapshot.motionMode} motion ·{' '}
                      {previewModal.item.stageSnapshot.textLayers.length} text layers ·{' '}
                      {previewModal.item.stageSnapshot.stickerLayers.length} stickers
                    </p>
                    <p>
                      Audio: {previewModal.item.fxSnapshot.speed.toFixed(2)}x speed ·{' '}
                      {Math.round(previewModal.item.fxSnapshot.reverbMix * 100)}% reverb ·{' '}
                      {Math.round(previewModal.item.fxSnapshot.lowPassHz)} Hz filter
                    </p>
                    <p>
                      Effects:{' '}
                      {previewModal.item.stageSnapshot.effectLayers.length > 0
                        ? previewModal.item.stageSnapshot.effectLayers.map((e) => e.name).join(', ')
                        : 'Clean base grade'}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewModal(null)}
                      className="h-11 rounded-xl border border-white/12 px-4 text-xs font-medium text-[#F4EFEA]"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const id = previewModal.item.id;
                        setPreviewModal(null);
                        onUseCommunityTemplate(id);
                      }}
                      className="flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D]"
                    >
                      <span>Use Template in New Project</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#E59A4C]">
                      MLC Official Preset · {previewModal.item.aspectRatio}
                    </p>
                    <h2 className="font-display text-xl font-medium text-[#F4EFEA]">
                      {previewModal.item.title}
                    </h2>
                    <p className="text-xs text-[#9E958B]">{previewModal.item.subtitle}</p>
                  </div>

                  <div className="rounded-xl border border-white/8 bg-[#100E0D] p-3.5 text-xs text-[#C7BEB4]">
                    {previewModal.item.tags}
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewModal(null)}
                      className="h-11 rounded-xl border border-white/12 px-4 text-xs font-medium text-[#F4EFEA]"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tpl = previewModal.item;
                        setPreviewModal(null);
                        onOpenTemplatePreset(tpl);
                      }}
                      className="flex h-11 items-center gap-2 rounded-xl bg-[#E59A4C] px-5 text-xs font-semibold text-[#110F0D]"
                    >
                      <span>Use Template in New Project</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 5-Tab Home Bottom Navigation Bar (Never Shown Inside Editor) */}
      <nav
        aria-label="Home navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#11100E]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-[60px] max-w-[1200px] grid-cols-5 items-center px-1 sm:px-4">
          {HOME_NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            const showUnread = id === 'inbox' && unreadCount > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A4C] ${
                  isActive
                    ? 'text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 h-0.5 w-6 rounded-full bg-[#E59A4C]"
                  />
                )}
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="h-5 w-5" aria-hidden={true} />
                  {showUnread && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E59A4C] px-1 text-[10px] font-bold leading-none text-[#110F0D] font-mono-tabular">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[11px] leading-none tracking-tight ${
                    isActive ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
