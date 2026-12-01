import {
  ArrowDownWideNarrow, ArrowRight, ArrowUpFromLine, BookOpen, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleAlert, CircleCheck, CircleHelp, Clock, CloudSun, Compass, Contrast, Copy, Download, Eraser, Expand, ExternalLink, Eye, EyeOff,
  Hand, Image, ImagePlus, Info, Layers, LayoutGrid, LoaderCircle, Lock, LogOut, Menu, Minus, Monitor, Package, PanelRight, Pencil, Plus,
  RotateCw, Search, Share2, Shield, SlidersHorizontal, SpellCheck, Trash2, User, WandSparkles, X, ZoomIn, ZoomOut,
} from 'lucide-react';

/** 아이콘 이름 → Lucide (모두 같은 두께의 선 아이콘) */
const ICONS = {
  upload: ArrowUpFromLine,
  download: Download,
  share: Share2,
  sparkles: WandSparkles,
  check: Check,
  checkCircle: CircleCheck,
  x: X,
  search: Search,
  image: Image,
  imagePlus: ImagePlus,
  box: Package,
  user: User,
  trash: Trash2,
  refresh: RotateCw,
  menu: Menu,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  chevronDown: ChevronDown,
  chevronUp: ChevronUp,
  arrowRight: ArrowRight,
  sort: ArrowDownWideNarrow,
  history: Clock,
  shield: Shield,
  logout: LogOut,
  copy: Copy,
  alert: CircleAlert,
  info: Info,
  help: CircleHelp,
  book: BookOpen,
  compass: Compass,
  desktop: Monitor,
  eye: Eye,
  eyeOff: EyeOff,
  contrast: Contrast,
  hand: Hand,
  cloudSun: CloudSun,
  camera: Camera,
  eraser: Eraser,
  plus: Plus,
  minus: Minus,
  wand: WandSparkles,
  edit: Pencil,
  external: ExternalLink,
  filter: SlidersHorizontal,
  lock: Lock,
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
  fit: Expand,
  panelRight: PanelRight,
  layers: Layers,
  grid: LayoutGrid,
  loader: LoaderCircle,
  spellcheck: SpellCheck,
};

/** size 는 px. 선 두께는 크기와 상관없이 같은 px(absoluteStrokeWidth)로 그려서
 *  작은 아이콘 · 큰 아이콘이 한 세트처럼 보인다 */
export default function Icon({ name, size = 16, strokeWidth = 1.5, className, title }) {
  const Svg = ICONS[name];
  if (!Svg) return null;
  return (
    <Svg
      size={size}
      strokeWidth={strokeWidth}
      absoluteStrokeWidth
      className={`icon ${className || ''}`}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : undefined}
    />
  );
}
