import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowDownWideShort, faArrowRight, faCamera, faCircleHalfStroke, faCloudSun, faDesktop, faEraser, faArrowRightFromBracket, faArrowUpFromBracket, faArrowUpRightFromSquare, faBars,
  faBookOpen, faBoxOpen, faCheck, faChevronDown, faChevronLeft, faChevronRight, faChevronUp, faCircleCheck,
  faCircleExclamation, faCircleInfo, faDownload, faExpand, faLayerGroup, faLock, faMagnifyingGlass,
  faMagnifyingGlassMinus, faMagnifyingGlassPlus, faPen, faPlus, faRotateRight, faShareNodes, faShieldHalved,
  faSliders, faSpinner, faTableCellsLarge, faTableColumns, faWandMagicSparkles, faXmark,
} from '@fortawesome/free-solid-svg-icons';
import {
  faClock, faCompass, faCopy, faEye, faEyeSlash, faHand, faImage, faCircleQuestion, faTrashCan, faUser,
} from '@fortawesome/free-regular-svg-icons';

/** 아이콘 이름 → Font Awesome (solid 기본, 가벼워 보여야 하는 곳은 regular) */
const ICONS = {
  upload: faArrowUpFromBracket,
  download: faDownload,
  share: faShareNodes,
  sparkles: faWandMagicSparkles,
  check: faCheck,
  checkCircle: faCircleCheck,
  x: faXmark,
  search: faMagnifyingGlass,
  image: faImage,
  imagePlus: faImage,
  box: faBoxOpen,
  user: faUser,
  trash: faTrashCan,
  refresh: faRotateRight,
  menu: faBars,
  chevronLeft: faChevronLeft,
  chevronRight: faChevronRight,
  chevronDown: faChevronDown,
  chevronUp: faChevronUp,
  arrowRight: faArrowRight,
  sort: faArrowDownWideShort,
  history: faClock,
  shield: faShieldHalved,
  logout: faArrowRightFromBracket,
  copy: faCopy,
  alert: faCircleExclamation,
  info: faCircleInfo,
  help: faCircleQuestion,
  book: faBookOpen,
  compass: faCompass,
  desktop: faDesktop,
  eye: faEye,
  eyeOff: faEyeSlash,
  contrast: faCircleHalfStroke,
  hand: faHand,
  cloudSun: faCloudSun,
  camera: faCamera,
  eraser: faEraser,
  plus: faPlus,
  wand: faWandMagicSparkles,
  edit: faPen,
  external: faArrowUpRightFromSquare,
  filter: faSliders,
  lock: faLock,
  zoomIn: faMagnifyingGlassPlus,
  zoomOut: faMagnifyingGlassMinus,
  fit: faExpand,
  panelRight: faTableColumns,
  layers: faLayerGroup,
  grid: faTableCellsLarge,
  loader: faSpinner,
};

/** size 는 px. strokeWidth 는 이전(선 아이콘) API 호환용으로 받기만 한다 */
// eslint-disable-next-line no-unused-vars
export default function Icon({ name, size = 16, strokeWidth, className, title }) {
  const icon = ICONS[name];
  if (!icon) return null;
  return (
    <FontAwesomeIcon
      icon={icon}
      className={className}
      style={{ fontSize: size, width: size, height: size }}
      title={title}
      aria-hidden={title ? undefined : true}
    />
  );
}
