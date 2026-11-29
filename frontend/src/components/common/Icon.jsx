import {
  ArrowRight, ArrowUpDown, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleAlert, CircleCheck, CircleHelp,
  Copy, Download, ExternalLink, History, Image, ImagePlus, Info, Layers, LayoutGrid, LoaderCircle, Lock, LogOut, Maximize,
  Menu, Package, PanelRight, Pencil, Plus, RefreshCw, Search, Share2, Shield, SlidersHorizontal, Sparkles, Trash2, Upload,
  User, WandSparkles, X, ZoomIn, ZoomOut,
} from 'lucide-react';

/** 아이콘 이름 → lucide 컴포넌트 (1.5px 라인, 16px 기준) */
const ICONS = {
  upload: Upload,
  download: Download,
  share: Share2,
  sparkles: Sparkles,
  check: Check,
  checkCircle: CircleCheck,
  x: X,
  search: Search,
  image: Image,
  imagePlus: ImagePlus,
  box: Package,
  user: User,
  trash: Trash2,
  refresh: RefreshCw,
  menu: Menu,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  chevronDown: ChevronDown,
  chevronUp: ChevronUp,
  arrowRight: ArrowRight,
  sort: ArrowUpDown,
  history: History,
  shield: Shield,
  logout: LogOut,
  copy: Copy,
  alert: CircleAlert,
  info: Info,
  help: CircleHelp,
  book: BookOpen,
  plus: Plus,
  wand: WandSparkles,
  edit: Pencil,
  external: ExternalLink,
  filter: SlidersHorizontal,
  lock: Lock,
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
  fit: Maximize,
  panelRight: PanelRight,
  layers: Layers,
  grid: LayoutGrid,
  loader: LoaderCircle,
};

export default function Icon({ name, size = 16, strokeWidth = 1.5, className, title }) {
  const Cmp = ICONS[name];
  if (!Cmp) return null;
  return (
    <Cmp
      className={className}
      size={size}
      strokeWidth={strokeWidth}
      absoluteStrokeWidth
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : undefined}
      focusable="false"
    />
  );
}
