/** 内容包规范的类型定义（对应 PACK-SPEC.md v1）。 */

export interface PackLayerDef {
  name: string;
  file: string;
  /** 父骨骼名；null = 挂在根上；省略 = 按命名规则自动推断 */
  parent?: string | null;
  /** 绘制层级，小的在下面；省略 = 按 layers 数组顺序 */
  z?: number;
  /** 静态图层：不参与骨骼动画（阴影等） */
  static?: boolean;
  /** 枢轴（画布像素坐标）；省略 = 按命名规则从 alpha 包围盒推断 */
  pivot?: [number, number];
}

export interface PackManifest {
  apiVersion: number;
  id: string;
  name: string;
  author?: string;
  version?: string;
  canvas: { w: number; h: number };
  layers?: PackLayerDef[];
  /** slot -> variant -> 文件路径 */
  slots?: Record<string, Record<string, string>>;
  permissions?: string[];
}

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'outBack' | 'outElastic';

export type ClipOp =
  | { op: 'rotate'; bone: string; to: number; dur?: number; ease?: Ease; priority?: number }
  | { op: 'move'; bone: string; to: [number, number]; dur?: number; ease?: Ease; priority?: number }
  | { op: 'scale'; bone: string; to: number; dur?: number; ease?: Ease; priority?: number }
  | { op: 'swap'; slot: string; to: string; dur?: number; priority?: number }
  | { op: 'spring'; bone: string; kick: number }
  | { op: 'look'; at: 'up' | 'down' | 'left' | 'right' | 'front' | 'cursor'; dur?: number }
  | { op: 'wait'; dur: number };

export type Clip = ClipOp[];

export type TriggerType = 'idle' | 'always' | 'hover' | 'typing' | 'interval';

export interface IdleSlot {
  id: number;
  /** 空槽 */
  clip?: string;
  weight?: number;
  /** 冷却秒数 */
  cooldown?: number;
  /** 可与其他动作叠加播放 */
  overlay?: boolean;
  trigger?: { type: TriggerType; after?: number; every?: number };
}

/** 归一化后的骨骼（运行时对象） */
export interface Bone {
  id: string;
  parent: string | null;
  pivot: { x: number; y: number };
  children: string[];
  z: number;
  static: boolean;
  /** 基础姿态（由行为层每帧计算） */
  baseRot: number;
  baseScale: number;
  baseX: number;
  baseY: number;
  /** clip 覆盖 */
  clipRot: number;
  clipScale: number;
  clipX: number;
  clipY: number;
  clipW: number;
  /** 弹簧状态 */
  rot: number;
  rotV: number;
  scale: number;
  scaleV: number;
  x: number;
  xV: number;
  y: number;
  yV: number;
  /** 弹簧频率 */
  hz: number;
  damping: number;
}

export interface SlotLayer {
  slot: string;
  variant: string;
  /** 当前显示的不透明度（切换时淡入淡出） */
  alpha: number;
}
