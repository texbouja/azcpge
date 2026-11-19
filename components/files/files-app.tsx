"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useAuthStore, redirectToLogin, saveRedirectAfterLogin } from '@/stores/auth-store';
import { useAccountStore } from "@/stores/account-store";
import { useEmailStore } from "@/stores/email-store";
import { SEGMENT_PARTAGES, useFileStore, resourceServerRef, type UploadResult } from "@/stores/file-store";
import { toast } from "@/stores/toast-store";
import { cn, formatFileSize } from "@/lib/utils";
import { refusDeQuota } from "@/lib/quota/refus";
import { NavigationRail } from "@/components/layout/navigation-rail";
import { MobileHeader } from "@/components/layout/mobile-header";
import { SidebarAppsModal } from "@/components/layout/sidebar-apps-modal";
import { InlineAppView } from "@/components/layout/inline-app-view";
import { useSidebarApps } from "@/hooks/use-sidebar-apps";
import { useIsEmbedded } from "@/hooks/use-is-embedded";
import { useIsFocusedProTab } from "@/hooks/use-pane-context";
import { useIsMobile } from "@/hooks/use-media-query";
import { useRefreshGesture } from "@/hooks/use-refresh-gesture";
import { usePolicyStore } from "@/stores/policy-store";
import { FileBrowser } from "@/components/files/file-browser";
import type { FileNodeRights } from "@/lib/jmap/types";
import { ImagePreviewModal } from "@/components/files/image-preview-modal";
import { FilePreviewModal } from "@/components/files/file-preview-modal";
import { WopiEditor } from "@/components/files/wopi-editor";
import { useWopiStatus, canWopiOpen, fileExtension } from "@/hooks/use-wopi-status";
import { useSisStore } from "@/stores/sis-store";
import { useRouter } from "@/i18n/navigation";

/** Le type d'un document neuf (0.50, lot 6), par extension. */
const TYPE_DU_DOCUMENT: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
import { AppTopBannerSlot } from "@/components/plugins/app-top-banner-slot";
import { AlertTriangle, Loader2 } from "@/components/icons";
import { isFilePreviewable } from "@/lib/file-preview";
import { isImageFile, isPdfFile } from "@/components/files/file-icons";
import { LecturePdf } from "@/components/lms/lecture-pdf";
import { appPath, buildFilesPath, parseFilesPath, type FilesDeepLink } from "@/lib/deep-links";
import { consumePendingDeepLinkEntry, subscribePendingDeepLink } from "@/lib/deep-link-handoff";
import { useDeepLinkUrl } from "@/hooks/use-deep-link-url";
import { useProInterfaceActive } from "@/components/pro/pro-interface-redirect";

export interface FilesAppProps {
  /** Path segments after `/files` - the folder path, one segment per level. */
  linkSegments?: string[];
}

export function FilesApp({ linkSegments: routeSegments }: FilesAppProps = {}) {
  const linkSegments = routeSegments;
  const t = useTranslations("files");
  const tDeepLink = useTranslations("deep_link");
  const filesEnabled = usePolicyStore((s) => s.isFeatureEnabled('filesEnabled'));
  const { isAuthenticated, logout, checkAuth, isLoading: authLoading, client } = useAuthStore();
  const activeAccountId = useAuthStore((s) => s.activeAccountId);
  const getClientForAccount = useAuthStore((s) => s.getClientForAccount);
  const accounts = useAccountStore((s) => s.accounts);
  const { showAppsModal, inlineApp, loadedApps, handleManageApps, handleInlineApp, closeInlineApp, closeAppsModal } = useSidebarApps();
  const [initialCheckDone, setInitialCheckDone] = useState(() => useAuthStore.getState().isAuthenticated && !!useAuthStore.getState().client);
  const { quota, isPushConnected, fetchQuota } = useEmailStore();
  const {
    currentPath,
    resources,
    isLoading,
    error,
    supportsFiles,
    selectedResources,
    uploadProgress,
    migrationProgress,
    clipboard,
    initClient,
    checkSupport,
    migrateLegacyFlatNodes,
    navigate,
    navigateByPath,
    refresh,
    createDirectory,
    uploadFile: _uploadFile,
    uploadFiles,
    uploadFolder,
    deleteResource,
    deleteResources,
    renameResource,
    downloadResource,
    getImageUrl,
    getFileContent,
    createTextFile,
    createEmptyFile,
    duplicateResource,
    downloadResources,
    moveToFolderId,
    cutResources,
    copyResources,
    pasteResources,
    toggleSelect,
    clearSelection,
    setSelection,
    favorites,
    recentFiles,
    toggleFavorite,
    addRecentFile,
    revealNode,
    renameNode,
    deleteNode,
    downloadNode,
    removeRecentFile,
    cancelUpload,
    undoLastAction,
    lastAction,
    shareResource,
  } = useFileStore();

  const isMobile = useIsMobile();
  const isEmbedded = useIsEmbedded();
  // Mountain View's desktop chrome: its top bar in place of the left rail.
  // The account the files client was last initialised for (`undefined` = never).
  // Tracked so a Pro-shell account switch re-initialises instead of showing the
  // previous account's files until a manual Home click.
  const initedAccountRef = useRef<string | null | undefined>(undefined);
  const filesBootstrapRef = useRef(false);

  const { dialogProps: confirmDialogProps, confirm: confirmDialog } = useConfirmDialog();
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<string | null>(null);
  // azcpge (0.64) : un PDF s'ouvre dans la liseuse du LMS (0.37), par-dessus la liste ;
  // OnlyOffice reste au menu, l'aperçu de Bulwark n'en a plus l'usage.
  const [lecturePdf, setLecturePdf] = useState<string | null>(null);
  // WOPI document editing (#425): name of the file open in the editor overlay.
  const [editFile, setEditFile] = useState<string | null>(null);
  const wopiStatus = useWopiStatus(filesEnabled);
  const isOfficeEditable = useCallback((name: string) => {
    // azcpge (0.50) : un `.md` est à l'éditeur Markdown maison, un `.txt` à l'aperçu
    // de Fichiers — jamais à OnlyOffice, qui sait pourtant les ouvrir.
    const ext = fileExtension(name);
    if (ext === "md" || ext === "txt") return false;
    return canWopiOpen(wopiStatus, name);
  }, [wopiStatus]);

  // Check auth on mount – skip when already authenticated so that navigating
  // between routes doesn't retrigger checkAuth's transient `{ client: null,
  // isLoading: true }` reset, which was flashing the spinner on every nav.
  useEffect(() => {
    const state = useAuthStore.getState();
    if (state.isAuthenticated && state.client) {
      setInitialCheckDone(true);
      return;
    }
    checkAuth().finally(() => {
      setInitialCheckDone(true);
    });
  }, [checkAuth]);

  // Redirect if not authenticated
  useEffect(() => {
    if (initialCheckDone && !isAuthenticated && !authLoading) {
      saveRedirectAfterLogin();
      redirectToLogin();
    }
  }, [initialCheckDone, isAuthenticated, authLoading]);

  // Initialize JMAP files client. In the Pro shell, all connected accounts
  // are surfaced as top-level folders at the root, so we *don't* auto-attach
  // to the active account - the user picks one explicitly.
  useEffect(() => {
    if (!isAuthenticated || !client) return;
    // Re-run when the ACTIVE account changes (Pro multi-account switch), not
    // just once - otherwise the previous account's files linger until a manual
    // Home click.
    if (initedAccountRef.current === activeAccountId) return;
    const switched = initedAccountRef.current !== undefined;
    initedAccountRef.current = activeAccountId;
    if (isEmbedded) {
      useFileStore.getState().clearClient();
    } else {
      if (switched) {
        // Drop the previous account's attached view so its files don't linger,
        // and let the bootstrap effect below re-list for the new account.
        useFileStore.getState().clearClient();
        filesBootstrapRef.current = false;
      }
      initClient(client, activeAccountId);
    }
  }, [isAuthenticated, client, initClient, activeAccountId, isEmbedded]);

  // Intercept browser refresh gestures (F5, Ctrl/Cmd+R, pull-to-refresh)
  // and refresh files via JMAP instead of reloading the page.
  const { indicator: refreshIndicator } = useRefreshGesture({
    enabled: isAuthenticated && !!client && supportsFiles === true,
    onRefresh: async () => {
      await refresh();
    },
  });

  // ---- Deep links (#733) ---------------------------------------------------
  // `/files/<folder>/<sub>` walks the drive to that folder; `?preview=<name>`
  // opens a file there once the listing arrives. The link is parked on mount
  // and claimed by whichever of the two paths below gets there first: the
  // bootstrap that runs after a capability check on a cold load, or the effect
  // for when the store already knows files are supported.
  const filesLinkRef = useRef<FilesDeepLink | null>(null);
  const pendingPreviewRef = useRef<string | null>(null);
  useEffect(() => {
    // Inside the Pro shell the route is /pro, so the segments arrive through
    // the handoff the redirect parked rather than as route params.
    const entry = linkSegments ? { segments: linkSegments } : consumePendingDeepLinkEntry('files');
    if (!entry) return;
    const link = parseFilesPath(entry.segments, new URLSearchParams(entry.search ?? window.location.search));
    // Never overwrite with null: this effect re-runs (twice on mount under
    // StrictMode) and the handoff only yields its segments once.
    if (link) filesLinkRef.current = link;
  }, [linkSegments]);

  const takeFilesLink = useCallback(() => {
    const link = filesLinkRef.current;
    filesLinkRef.current = null;
    if (link?.preview) pendingPreviewRef.current = link.preview;
    return link;
  }, []);

  // Pro shell only: this surface stays mounted for the whole session, so links
  // arriving after mount are delivered live instead of being parked forever.
  // The bootstrap has already run by then - walk the drive directly and let
  // the preview effect below claim `pendingPreviewRef` once the listing lands.
  // Embedded-only: during a cold-load redirect the standard instance renders
  // briefly and must not steal the link parked for the Pro one.
  const navigateByPathRef = useRef(navigateByPath);
  navigateByPathRef.current = navigateByPath;
  useEffect(() => {
    if (!isEmbedded) return;
    return subscribePendingDeepLink('files', (segments, search) => {
      const link = parseFilesPath(segments, new URLSearchParams(search ?? window.location.search));
      if (!link) return;
      if (link.preview) pendingPreviewRef.current = link.preview;
      void navigateByPathRef.current(link.path);
    });
  }, [isEmbedded]);

  // Check support and load the first listing after the client is initialized.
  // One effect, run once: `checkSupport` publishes `supportsFiles` before it
  // resolves, so splitting the cold path from the warm one would have them
  // race - the warm one following the deep link while the cold one, a tick
  // later, listed the root on top of it.
  const storeClient = useFileStore(s => s.client);
  useEffect(() => {
    if (filesBootstrapRef.current) return;
    if (!storeClient) return;
    filesBootstrapRef.current = true;

    void (async () => {
      const firstCheck = supportsFiles === null;
      if (firstCheck) {
        if (!await checkSupport()) return;
        // Upgrade any files created by older builds (flat path-encoded names)
        // into the real FileNode hierarchy before the first listing.
        await migrateLegacyFlatNodes();
      } else if (supportsFiles !== true) {
        return;
      }

      // A deep link replaces the root listing rather than following it -
      // listing the root first would strand the user there and rewrite the
      // URL they arrived on.
      const link = takeFilesLink();
      if (link && link.path !== '/') await navigateByPath(link.path);
      else if (firstCheck) await navigate(null);
    })();
  }, [storeClient, supportsFiles, checkSupport, migrateLegacyFlatNodes, navigate, navigateByPath, takeFilesLink]);

  // The preview waits for the folder listing: the modal is keyed by file name
  // and can only render once that name is in `resources`.
  useEffect(() => {
    const pending = pendingPreviewRef.current;
    if (!pending) return;
    const resource = resources.find((r) => r.name === pending);
    if (!resource) return;
    pendingPreviewRef.current = null;
    if (isPdfFile(pending)) {
      setLecturePdf(pending);
    } else if (isFilePreviewable(pending)) {
      setPreviewFile(pending);
    } else {
      toast.error(tDeepLink('file_not_found'));
    }
  }, [resources, tDeepLink]);

  const handleNavigate = useCallback((path: string, resourceId?: string | null) => {
    // Pro shell only: the Account breadcrumb segment signals "go to this
    // account's filesystem root" via a sentinel, distinguishing it from a
    // Home click (which detaches the account and returns to the picker).
    if (resourceId === '__account_root__') {
      void navigate(null);
      return;
    }
    if (isEmbedded && path === '/' && resourceId === undefined) {
      useFileStore.getState().clearClient();
      return;
    }
    if (path.startsWith(`/${SEGMENT_PARTAGES}/`)) {
      // Sous « Partagés avec moi », le chemin porte toute la pile : un clic
      // dans l'arbre n'empile pas le dossier sur le chemin courant.
      navigateByPath(path);
    } else if (resourceId !== undefined) {
      // Direct ID-based navigation (directory click, breadcrumb dropdown folder)
      navigate(resourceId, path.split('/').pop() || '');
    } else {
      // Path-based navigation (breadcrumbs, favorites, recent files)
      navigateByPath(path);
    }
  }, [navigate, navigateByPath, isEmbedded]);

  const handleCreateFolder = useCallback(async (name: string) => {
    try {
      await createDirectory(name);
      toast.success(t("create_folder_success"));
    } catch (err) {
      console.error("Failed to create folder:", err);
      toast.error(t("create_folder_error"));
    }
  }, [createDirectory, t]);

  const maxSizeUpload = client?.getMaxSizeUpload() || 0;

  // **Le quota du socle** (0.10.4, lot 4) : la jauge suit chaque dépôt et
  // chaque retrait ; un refus dit la place prise, la place permise, la demande.
  const rafraichirLaJauge = useCallback(() => {
    if (client) void fetchQuota(client);
  }, [client, fetchQuota]);
  useEffect(() => {
    if (client && !quota) rafraichirLaJauge();
  }, [client, quota, rafraichirLaJauge]);
  const signalerLEchec = useCallback((err: unknown, cle: string) => {
    const q = refusDeQuota(err);
    if (q) {
      toast.error(t("quota_depasse", { utilise: formatFileSize(q.utilise), quota: formatFileSize(q.quota), demande: formatFileSize(q.demande) }));
    } else if (err instanceof Error && err.message === "lms_en_lecture") {
      toast.error(t("lms_en_lecture"));
    } else {
      toast.error(t(cle));
    }
  }, [t]);

  const showUploadResult = useCallback(({ uploaded, canceled }: UploadResult) => {
    if (canceled) {
      toast.info(t("upload_canceled"), uploaded > 0 ? t("upload_canceled_partial", { count: uploaded }) : undefined);
    } else if (uploaded > 0) {
      toast.success(t("upload_success", { count: uploaded }));
    }
  }, [t]);

  const handleUploadFiles = useCallback(async (files: File[]) => {
    if (maxSizeUpload > 0) {
      const oversized = files.filter(f => f.size > maxSizeUpload);
      files = files.filter(f => f.size <= maxSizeUpload);
      if (oversized.length > 0) {
        toast.error(t("file_too_large", { name: oversized[0].name, max: formatFileSize(maxSizeUpload) }));
      }
    }
    if (files.length === 0) return;
    try {
      showUploadResult(await uploadFiles(files));
    } catch (err) {
      console.error("Failed to upload files:", err);
      signalerLEchec(err, "upload_error");
    } finally {
      rafraichirLaJauge();
    }
  }, [uploadFiles, t, maxSizeUpload, showUploadResult, signalerLEchec, rafraichirLaJauge]);

  const handleUploadFolder = useCallback(async (files: File[]) => {
    if (maxSizeUpload > 0) {
      const oversized = files.filter(f => f.size > maxSizeUpload);
      files = files.filter(f => f.size <= maxSizeUpload);
      if (oversized.length > 0) {
        toast.error(t("file_too_large", { name: oversized[0].name, max: formatFileSize(maxSizeUpload) }));
      }
    }
    if (files.length === 0) return;
    try {
      showUploadResult(await uploadFolder(files));
    } catch (err) {
      console.error("Failed to upload folder:", err);
      signalerLEchec(err, "upload_error");
    } finally {
      rafraichirLaJauge();
    }
  }, [uploadFolder, t, maxSizeUpload, showUploadResult, signalerLEchec, rafraichirLaJauge]);

  // Les dossiers qui portent une publication du LMS, et ceux qui les contiennent (0.42, lot 9) :
  // les supprimer ici est sans retour, et la publication quitte le LMS.
  const [porteurs, setPorteurs] = useState<Set<string>>(new Set());
  const [tenues, setTenues] = useState<Record<string, string[]>>({});
  useEffect(() => {
    let vivant = true;
    apiFetch("/api/fichiers/publications", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? ((await r.json()) as { porteurs: string[]; tenues?: Record<string, string[]> }) : { porteurs: [], tenues: {} }))
      .then((l) => {
        if (!vivant) return;
        setPorteurs(new Set(l.porteurs));
        setTenues(l.tenues ?? {});
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [currentPath]);
  const portePublication = useCallback((ids: Array<string | undefined>) => ids.some((id) => !!id && porteurs.has(id)), [porteurs]);

  const handleDelete = useCallback(async (name: string) => {
    const publication = portePublication([resources.find((r) => r.name === name)?.id]);
    const confirmed = await confirmDialog({
      title: t("delete_confirm_title"),
      message: t(publication ? "delete_publication_message" : "delete_confirm_message", { name }),
      confirmText: t("delete"),
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      await deleteResource(name);
      toast.success(t("delete_success"));
      rafraichirLaJauge();
    } catch (err) {
      console.error("Failed to delete:", err);
      signalerLEchec(err, "delete_error");
    }
  }, [deleteResource, confirmDialog, t, signalerLEchec, rafraichirLaJauge, portePublication, resources]);

  const handleBatchDelete = useCallback(async (names: string[]) => {
    const publication = portePublication(names.map((n) => resources.find((r) => r.name === n)?.id));
    const confirmed = await confirmDialog({
      title: t("delete_confirm_title"),
      message: t(publication ? "batch_delete_publication_message" : "batch_delete_confirm_message", { count: names.length }),
      confirmText: t("delete"),
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      await deleteResources(names);
      toast.success(t("batch_delete_success", { count: names.length }));
      rafraichirLaJauge();
    } catch (err) {
      console.error("Failed to batch delete:", err);
      signalerLEchec(err, "delete_error");
    }
  }, [deleteResources, confirmDialog, t, signalerLEchec, rafraichirLaJauge, portePublication, resources]);

  const handleUndo = useCallback(async () => {
    try {
      await undoLastAction();
      toast.success(t("undo_success"));
    } catch (err) {
      console.error("Failed to undo:", err);
      toast.error(t("undo_error"));
    }
  }, [undoLastAction, t]);

  const handleRename = useCallback(async (oldName: string, newName: string) => {
    try {
      await renameResource(oldName, newName);
      toast.success(t("rename_success"), {
        action: { label: t("undo"), onClick: handleUndo },
      });
    } catch (err) {
      console.error("Failed to rename:", err);
      toast.error(t("rename_error"));
    }
  }, [renameResource, t, handleUndo]);

  const findResourceId = useCallback((name: string) => {
    const r = resources.find(res => res.name === name);
    return r?.id || name;
  }, [resources]);

  const handleDownload = useCallback(async (name: string) => {
    try {
      await downloadResource(name);
      addRecentFile(name, findResourceId(name));
    } catch (err) {
      console.error("Failed to download:", err);
      toast.error(t("download_error"));
    }
  }, [downloadResource, addRecentFile, findResourceId, t]);

  const handleBatchDownload = useCallback(async (names: string[]) => {
    try {
      await downloadResources(names);
    } catch (err) {
      console.error("Failed to batch download:", err);
      toast.error(t("download_error"));
    }
  }, [downloadResources, t]);

  const handleCreateTextFile = useCallback(async (name: string) => {
    try {
      await createTextFile(name);
      toast.success(t("create_file_success"));
    } catch (err) {
      console.error("Failed to create file:", err);
      toast.error(t("create_file_error"));
    }
  }, [createTextFile, t]);

  // **Un document neuf** (0.50, lot 6) : vide dans Files, l'éditeur le crée en s'ouvrant.
  const handleCreateDocument = useCallback(async (name: string) => {
    const type = TYPE_DU_DOCUMENT[fileExtension(name)];
    if (!type) return;
    try {
      await createEmptyFile(name, type);
      setEditFile(name);
    } catch (err) {
      console.error("Failed to create document:", err);
      toast.error(t("create_file_error"));
    }
  }, [createEmptyFile, t]);

  const handleDuplicate = useCallback(async (name: string) => {
    try {
      await duplicateResource(name);
      toast.success(t("duplicate_success"));
    } catch (err) {
      console.error("Failed to duplicate:", err);
      toast.error(t("duplicate_error"));
    }
  }, [duplicateResource, t]);

  const handleMoveTo = useCallback(async (names: string[], targetId: string | null) => {
    try {
      await moveToFolderId(names, targetId);
      toast.success(t("move_success", { count: names.length }), {
        action: { label: t("undo"), onClick: handleUndo },
      });
    } catch (err) {
      console.error("Failed to move:", err);
      toast.error(t("move_error"));
    }
  }, [moveToFolderId, t, handleUndo]);

  const handlePaste = useCallback(async () => {
    try {
      await pasteResources();
      toast.success(t("paste_success"), {
        action: lastAction ? { label: t("undo"), onClick: handleUndo } : undefined,
      });
      rafraichirLaJauge();
    } catch (err) {
      console.error("Failed to paste:", err);
      signalerLEchec(err, "paste_error");
    }
  }, [pasteResources, t, lastAction, handleUndo, signalerLEchec, rafraichirLaJauge]);

  const handlePreviewImage = useCallback((name: string) => {
    setPreviewImage(name);
    addRecentFile(name, findResourceId(name));
  }, [addRecentFile, findResourceId]);

  const handlePreviewFile = useCallback((name: string) => {
    setPreviewFile(name);
    addRecentFile(name, findResourceId(name));
  }, [addRecentFile, findResourceId]);

  const handleRenameNode = useCallback(async (id: string, newName: string) => {
    try {
      await renameNode(id, newName);
      toast.success(t("rename_success"), {
        action: { label: t("undo"), onClick: handleUndo },
      });
    } catch (err) {
      console.error("Failed to rename:", err);
      toast.error(t("rename_error"));
    }
  }, [renameNode, t, handleUndo]);

  const handleDeleteNode = useCallback(async (id: string, name: string) => {
    const confirmed = await confirmDialog({
      title: t("delete_confirm_title"),
      message: t(portePublication([id]) ? "delete_publication_message" : "delete_confirm_message", { name }),
      confirmText: t("delete"),
      variant: "destructive",
    });
    if (!confirmed) return;
    try {
      await deleteNode(id);
      toast.success(t("delete_success"));
    } catch (err) {
      console.error("Failed to delete:", err);
      toast.error(t("delete_error"));
    }
  }, [deleteNode, confirmDialog, t, portePublication]);

  const handleDownloadNode = useCallback(async (id: string) => {
    try {
      await downloadNode(id);
    } catch (err) {
      console.error("Failed to download:", err);
      toast.error(t("download_error"));
    }
  }, [downloadNode, t]);

  const handleRevealNode = useCallback(async (id: string) => {
    if (!await revealNode(id)) toast.error(tDeepLink("file_not_found"));
  }, [revealNode, tDeepLink]);

  // Recent files can live in any folder: open that folder, then the file.
  const handleOpenRecent = useCallback(async (id: string) => {
    const name = await revealNode(id);
    if (!name) {
      toast.error(tDeepLink("file_not_found"));
      return;
    }
    addRecentFile(name, id);
    if (isPdfFile(name)) setLecturePdf(name);
    else if (isOfficeEditable(name)) setEditFile(name);
    else if (isImageFile(name)) setPreviewImage(name);
    else if (isFilePreviewable(name)) setPreviewFile(name);
  }, [revealNode, addRecentFile, isOfficeEditable, tDeepLink]);

  // The permalink for the folder on screen. In the Pro shell only the focused
  // tab writes the address bar; the standard instance that renders while Pro
  // takes over a route stays silent.
  const proInterfaceActive = useProInterfaceActive();
  const isFocusedProTab = useIsFocusedProTab();
  const filesLinkPath = appPath(buildFilesPath(currentPath, previewFile ?? lecturePdf));
  useDeepLinkUrl(
    isEmbedded
      ? (isFocusedProTab ? filesLinkPath : null)
      : proInterfaceActive ? null : filesLinkPath,
  );

  const currentFilesAccountId = useFileStore((s) => s.currentAccountId);

  // azcpge (0.32.8, 0.32.9) : tout `.md` que Files montre s'ouvre dans
  // l'éditeur, par son identifiant — `compte:nœud` pour un partage, la
  // convention que le socle reprend.
  const router = useRouter();
  const aLesEditeurs = !!useSisStore((s) => s.session)?.ecrans?.lms?.consulter;
  const documentAOuvrir = (name: string): string | null => {
    // Les éditeurs vont avec le LMS consulté (0.32.9) : le staff, qui n'a que le mur, garde l'aperçu.
    // Un `.md` dans l'éditeur Markdown ; un `.quiz.json` dans l'éditeur des quiz (0.68.4).
    if (isEmbedded || !aLesEditeurs || !/\.(md|quiz\.json)$/i.test(name)) return null;
    return resources.find((r) => r.name === name && !r.isDirectory)?.id ?? null;
  };

  // Sharing: the browsing client (store-attached) drives the principal picker
  // and share mutations. supportsPrincipals() gates the whole Share affordance.
  const sharingEnabled = !!storeClient?.supportsPrincipals();
  const filesAccountId = storeClient?.getFilesAccountId() ?? null;
  const handleShare = useCallback(async (id: string, principalId: string, rights: FileNodeRights | null) => {
    await shareResource(id, principalId, rights);
  }, [shareResource]);

  // Pro shell only: all connected accounts are equal top-level entries at
  // the root. The root path "/" itself is a cross-account picker - no
  // account's files are shown until the user enters one.
  const accountFolders = isEmbedded
    ? accounts
        .filter((a) => a.isConnected)
        .map((a) => ({
          accountId: a.id,
          label: a.label || a.email,
          email: a.email,
          avatarColor: a.avatarColor,
        }))
    : [];
  const isAccountPicker = isEmbedded && currentFilesAccountId === null;
  const currentAccountLabel = isEmbedded && currentFilesAccountId
    ? (accounts.find((a) => a.id === currentFilesAccountId)?.label
        || accounts.find((a) => a.id === currentFilesAccountId)?.email
        || null)
    : null;

  const handleSelectAccount = useCallback((accountId: string) => {
    const nextClient = getClientForAccount(accountId);
    if (!nextClient) return;
    const store = useFileStore.getState();
    store.initClient(nextClient, accountId);
    // Reset supportsFiles so the existing checkSupport effect re-runs for
    // the freshly-attached client and triggers the initial navigate(null).
    useFileStore.setState({ supportsFiles: null });
  }, [getClientForAccount]);

  if (!isAuthenticated) return null;

  return (
    <div className={cn("flex flex-col overflow-hidden pt-[env(safe-area-inset-top)]", "bg-background", isEmbedded ? "h-full" : "h-dvh")}>
      <AppTopBannerSlot />
      {refreshIndicator}
      <div className="flex flex-1 min-h-0 overflow-hidden">
      {!isMobile && !isEmbedded && (
        <div className="w-14 bg-secondary flex flex-col flex-shrink-0" style={{ borderRight: '1px solid rgba(128, 128, 128, 0.3)' }}>
          <NavigationRail
            collapsed
            quota={quota}
            isPushConnected={isPushConnected}
            onLogout={logout}
            onManageApps={handleManageApps}
            onInlineApp={handleInlineApp}
            onCloseInlineApp={closeInlineApp}
            activeAppId={inlineApp?.id ?? null}
          />
        </div>
      )}

      <div className="flex flex-col flex-1 min-w-0">
        {inlineApp && (
          <InlineAppView apps={loadedApps} activeAppId={inlineApp!.id} onClose={closeInlineApp} />
        )}
        <div className={cn("flex flex-1 min-h-0", inlineApp && "hidden")}>
          <div className="flex-1 min-w-0 flex flex-col">
            {/* La barre des modules (titre, compte), comme le SIS ; plus de
                bouton qui ramenait au courrier (Sadik, 29 sept.). */}
            {!isEmbedded && <MobileHeader title={t("title")} sansMenu />}
            <div className="flex-1 min-h-0 flex flex-col">
              {!filesEnabled ? (
                <div className="flex items-center justify-center h-full">
                  <div className="max-w-lg text-center space-y-3 px-4">
                    <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
                    <p className="text-sm font-medium">{t("disabled_title")}</p>
                    <p className="text-xs text-muted-foreground">{t("disabled_description")}</p>
                  </div>
                </div>
              ) : supportsFiles === false ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-sm text-muted-foreground">{t("not_available")}</p>
                </div>
              ) : (
                <FileBrowser
                  onOpenPdf={(name) => {
                    addRecentFile(name, findResourceId(name));
                    setLecturePdf(name);
                  }}
                  currentPath={currentPath}
                  resources={resources}
                  isLoading={isLoading}
                  error={error}
                  selectedResources={selectedResources}
                  uploadProgress={uploadProgress}
                  clipboard={clipboard}
                  onNavigate={handleNavigate}
                  onCreateFolder={handleCreateFolder}
                  onUploadFiles={handleUploadFiles}
                  onUploadFolder={handleUploadFolder}
                  onCancelUpload={cancelUpload}
                  onDelete={handleDelete}
                  onBatchDelete={handleBatchDelete}
                  onRename={handleRename}
                  onDownload={handleDownload}
                  onBatchDownload={handleBatchDownload}
                  onRefresh={refresh}
                  onToggleSelect={toggleSelect}
                  onClearSelection={clearSelection}
                  onSetSelection={setSelection}
                  onCut={cutResources}
                  onCopy={copyResources}
                  onPaste={handlePaste}
                  onMoveTo={handleMoveTo}
                  onPreviewImage={handlePreviewImage}
                  onPreviewFile={handlePreviewFile}
                  isOfficeEditable={isOfficeEditable}
                  onEditFile={setEditFile}
                  isOpenableInEditor={(name) => documentAOuvrir(name) !== null}
                  onOpenInEditor={(name) => {
                    const id = documentAOuvrir(name);
                    if (id) router.push(`/lms/editeurs/${/\.quiz\.json$/i.test(name) ? "quiz" : "markdown"}?doc=${encodeURIComponent(id)}` as never);
                  }}
                  onCreateTextFile={handleCreateTextFile}
                  documentsNeufs={wopiStatus?.newExtensions ?? []}
                  onCreateDocument={handleCreateDocument}
                  onDuplicate={handleDuplicate}
                  getImageUrl={getImageUrl}
                  favorites={favorites}
                  recentFiles={recentFiles}
                  onToggleFavorite={toggleFavorite}
                  onOpenRecent={handleOpenRecent}
                  onRenameNode={handleRenameNode}
                  onDeleteNode={handleDeleteNode}
                  onDownloadNode={handleDownloadNode}
                  onRevealNode={handleRevealNode}
                  onRemoveRecent={removeRecentFile}
                  accountFolders={accountFolders}
                  onSelectAccount={handleSelectAccount}
                  accountPickerMode={isAccountPicker}
                  accountLabel={currentAccountLabel}
                  client={storeClient}
                  ownAccountId={filesAccountId}
                  sharingEnabled={sharingEnabled}
                  onShare={handleShare}
                  partagesTenus={tenues}
                />
              )}
            </div>
          </div>
        </div>

        {isMobile && !isEmbedded && (
          <NavigationRail
            orientation="horizontal"
            onManageApps={handleManageApps}
            onInlineApp={handleInlineApp}
            onCloseInlineApp={closeInlineApp}
            activeAppId={inlineApp?.id ?? null}
          />
        )}
      </div>

      {/* Image preview modal */}
      {previewImage && (
        <ImagePreviewModal
          name={previewImage}
          onClose={() => setPreviewImage(null)}
          onDownload={handleDownload}
          getImageUrl={getImageUrl}
        />
      )}

      {/* azcpge (0.64) : la liseuse, pour un PDF. */}
      {lecturePdf && (
        <LecturePdf
          key={lecturePdf}
          parDessus
          titre={lecturePdf.replace(/\.pdf$/i, "")}
          cle={`fichier:${resources.find((r) => r.name === lecturePdf)?.id ?? lecturePdf}`}
          charger={() => getFileContent(lecturePdf).then((r) => r.blob)}
          telecharger={() => handleDownload(lecturePdf)}
          onRetour={() => setLecturePdf(null)}
        />
      )}

      {/* File preview modal (text, audio, video, markdown) */}
      {previewFile && (
        <FilePreviewModal
          name={previewFile}
          cle={`${currentPath}/${previewFile}`}
          onClose={() => setPreviewFile(null)}
          onDownload={() => handleDownload(previewFile)}
          getFileContent={() => getFileContent(previewFile)}
          voisins={resources.filter((r) => !r.isDirectory).map((r) => r.name)}
          lireUnVoisin={(nom) => getFileContent(nom).then((r) => r.blob)}
        />
      )}

      {/* WOPI document editor overlay (#425) */}
      {editFile && (() => {
        const editResource = resources.find(r => r.name === editFile);
        if (!editResource) return null;
        // A file shared with the user lives in the owner's account (#1094).
        const node = resourceServerRef(editResource);
        return (
          <WopiEditor
            target={{ kind: "file", id: node.id, name: editResource.name }}
            accountId={node.accountId ?? filesAccountId}
            onClose={() => {
              setEditFile(null);
              // The editor may have saved new content - pick up size/mtime.
              refresh();
            }}
          />
        );
      })()}

      {/* Legacy file migration progress (issue #379) */}
      {migrationProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-[22rem] max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-primary animate-spin shrink-0" />
              <div>
                <p className="text-sm font-medium">{t("migration_title")}</p>
                <p className="text-xs text-muted-foreground">{t("migration_description")}</p>
              </div>
            </div>
            <div className="mt-4 h-1.5 bg-primary/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: migrationProgress.total > 0
                  ? `${(migrationProgress.current / migrationProgress.total) * 100}%`
                  : '0%' }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums text-end">
              {migrationProgress.current} / {migrationProgress.total}
            </p>
          </div>
        </div>
      )}

      <SidebarAppsModal isOpen={showAppsModal} onClose={closeAppsModal} />
      <ConfirmDialog {...confirmDialogProps} />
      </div>
    </div>
  );
}
