import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

// Approved A-series icons. Keep numbering aligned with the design selection.
function BaseIcon({ children, ...props }: IconProps) {
  return (
    <svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

// A-01 · 概览
export function OverviewIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="4" y="4" width="6" height="7" rx="1.4" />
      <rect x="14" y="4" width="6" height="4" rx="1.4" />
      <rect x="4" y="15" width="6" height="5" rx="1.4" />
      <rect x="14" y="12" width="6" height="8" rx="1.4" />
    </BaseIcon>
  );
}

// A-02 · 截图
export function ScreenshotIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 4H5a1 1 0 0 0-1 1v3m12-4h3a1 1 0 0 1 1 1v3M4 16v3a1 1 0 0 0 1 1h3m8 0h3a1 1 0 0 0 1-1v-3" />
      <rect x="8" y="8" width="8" height="8" rx="1" />
    </BaseIcon>
  );
}

// A-03 · 翻译
export function TranslationIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 6h10M8 3v3m3 0c-.8 5-3.4 8-7 10M5 9c1.1 2.7 3.4 5 6 6m2 5 4-10 4 10m-6.8-3h5.6" />
    </BaseIcon>
  );
}

// A-04 · 文字识别
export function OcrIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3.5 8V5.5a2 2 0 0 1 2-2H8M16 3.5h2.5a2 2 0 0 1 2 2V8M3.5 16v2.5a2 2 0 0 0 2 2H8M16 20.5h2.5a2 2 0 0 0 2-2V16" />
      <path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h5.5" />
    </BaseIcon>
  );
}

// A-05 · 服务
export function ServicesIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5" />
    </BaseIcon>
  );
}

// A-06 · 通用设置
export function SettingsIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 6h3m4 0h9M4 12h9m4 0h3M4 18h5m4 0h7" />
      <circle cx="9" cy="6" r="2" />
      <circle cx="15" cy="12" r="2" />
      <circle cx="11" cy="18" r="2" />
    </BaseIcon>
  );
}

// A-07 · 资料库
export function LibraryIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="4" y="4" width="4" height="16" rx="1" />
      <rect x="11" y="4" width="4" height="16" rx="1" />
      <path d="m18 5 3 14M4 8h4m3 7h4" />
    </BaseIcon>
  );
}

// A-11 · 矩形
export function RectangleIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
    </BaseIcon>
  );
}

// A-12 · 椭圆
export function EllipseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <ellipse cx="12" cy="12" rx="8" ry="6.5" />
    </BaseIcon>
  );
}

// A-15 · 画笔
export function PenIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m4 20 1-5L16 4l4 4L9 19l-5 1Zm10-14 4 4M5 15l4 4" />
    </BaseIcon>
  );
}

// A-16 · 文字
export function TextIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 7V5h14v2M12 5v14m-3 0h6" />
    </BaseIcon>
  );
}

// A-17 · 荧光笔
export function HighlightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m5 12 9-9 6 6-9 9-6-6Zm3 3-3 4h5l2-3M3 21h18m-9-16 6 6" />
    </BaseIcon>
  );
}

// A-18 · 马赛克
export function MosaicIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 12h16M12 4v16" />
      <rect x="12" y="4" width="8" height="8" fill="currentColor" opacity="0.25" stroke="none" />
      <rect x="4" y="12" width="8" height="8" fill="currentColor" opacity="0.25" stroke="none" />
    </BaseIcon>
  );
}

// A-19 · 模糊
export function BlurIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>
      <circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" opacity=".6"/>
      <circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" opacity=".6"/>
      <circle cx="12" cy="6" r="1.2" fill="currentColor" stroke="none" opacity=".6"/>
      <circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none" opacity=".6"/>
      <circle cx="7" cy="7" r="0.8" fill="currentColor" stroke="none" opacity=".35"/>
      <circle cx="17" cy="7" r="0.8" fill="currentColor" stroke="none" opacity=".35"/>
      <circle cx="7" cy="17" r="0.8" fill="currentColor" stroke="none" opacity=".35"/>
      <circle cx="17" cy="17" r="0.8" fill="currentColor" stroke="none" opacity=".35"/>
    </BaseIcon>
  );
}

// A-20 · 橡皮擦
export function EraserIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m3 14 10-10 8 8-8 8H9l-6-6Zm5-5 8 8m-3 3h8" />
    </BaseIcon>
  );
}

// A-21 · 聚光灯
export function SpotlightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <g transform="translate(1.5 1.5) scale(.875)" strokeWidth={1.7 / .875}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
      </g>
    </BaseIcon>
  );
}

// A-22 · 撤销
export function UndoIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m8 5-5 5 5 5M3 10h11a6 6 0 0 1 0 12" transform="translate(0 -2)"/>
    </BaseIcon>
  );
}

// A-23 · 重做
export function RedoIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m16 3 5 5-5 5m5-5H10a6 6 0 0 0 0 12" />
    </BaseIcon>
  );
}

// A-24 · 贴图 / 置顶
export function PinIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m14 3 7 7m-6-6-5 5-3-1-3 3 9 9 3-3-1-3 5-5M8.5 15.5 3 21" />
    </BaseIcon>
  );
}

// A-25 · 保存 / 下载
export function SaveIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5" />
    </BaseIcon>
  );
}

// A-26 · 复制
export function CopyIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="8" y="8" width="12" height="13" rx="2" />
      <path d="M15 4H6a2 2 0 0 0-2 2v9" />
    </BaseIcon>
  );
}

// A-27 · 收藏
export function FavoriteIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m12 3.6 2.55 5.2 5.75.83-4.15 4.05.98 5.72L12 16.7l-5.13 2.7.98-5.72-4.15-4.05 5.75-.83L12 3.6Z" />
    </BaseIcon>
  );
}

// A-28 · 关闭 / 取消
export function CloseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m4.5 4.5 15 15M4.5 19.5 19.5 4.5" />
    </BaseIcon>
  );
}

// A-29 · 上传图片
export function UploadIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 15V3M8 7l4-4 4 4M4 15v5h16v-5" />
    </BaseIcon>
  );
}

// A-30 · 重试 / 恢复默认
export function RetryIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M19.5 10.5A7.8 7.8 0 1 0 18.8 16" />
      <path d="M19.8 5.2v5.3h-5.3" />
    </BaseIcon>
  );
}

// A-31 · 清空文本
export function ClearTextIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 5h16M4 10h10M4 15h5m5-1 6 6m-6 0 6-6" />
    </BaseIcon>
  );
}

// A-32 · 朗读
export function VolumeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 9h4l5-4v14l-5-4H4V9Zm12 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12" />
    </BaseIcon>
  );
}

// A-33 · 交换语言
export function SwapIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4" />
    </BaseIcon>
  );
}

// A-34 · 长截图
export function ScrollingIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5.5 3.5h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
      <path d="M5.5 12h13M5.5 8h13M5.5 16h13" />
      <path d="M8 8v8M16 8v8" />
    </BaseIcon>
  );
}

// A-38 · 编辑配置
export function EditIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path transform="translate(-1 1)" d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5m-10 0 1-4 8-8 3 3-8 8-4 1Zm7-10 3 3" />
    </BaseIcon>
  );
}

// A-39 · 测试连接
export function PulseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 12h4l3-7 4 14 3-7h4" />
    </BaseIcon>
  );
}

// A-40 · 删除
export function TrashIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
    </BaseIcon>
  );
}

// A-41 · 添加 / 增大
export function PlusIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 5v14M5 12h14" />
    </BaseIcon>
  );
}

// A-42 · 减小
export function MinusIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 12h14" />
    </BaseIcon>
  );
}

// A-43 · 展开 / 下拉
export function ChevronDownIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m6 9 6 6 6-6" />
    </BaseIcon>
  );
}

// A-44 · 收起 / 上调
export function ChevronUpIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m6 15 6-6 6 6" />
    </BaseIcon>
  );
}

// A-45 · 返回
export function BackIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m15 5-7 7 7 7" />
    </BaseIcon>
  );
}

// A-46 · 拖动排序
export function DragHandleIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="9" cy="7" r="1" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="7" r="1" fill="currentColor" stroke="none"/>
      <circle cx="9" cy="12" r="1" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/>
      <circle cx="9" cy="17" r="1" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="17" r="1" fill="currentColor" stroke="none"/>
    </BaseIcon>
  );
}

// A-48 · 搜索
export function SearchIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.2 4.2" />
    </BaseIcon>
  );
}

// A-49 · 更多属性
export function MoreIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
      <circle cx="15" cy="8" r="2.2" />
      <circle cx="9" cy="16" r="2.2" />
    </BaseIcon>
  );
}

// A-50 · 粗体
export function BoldIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7 4h6a4 4 0 0 1 0 8H7V4Zm0 8h7a4 4 0 0 1 0 8H7v-8" strokeWidth="2.4"/>
    </BaseIcon>
  );
}

// A-53 · 翻译 / 前往
export function ForwardIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </BaseIcon>
  );
}

// A-54 · 已完成
export function CheckIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </BaseIcon>
  );
}

// A-55 · 本地处理
export function ShieldIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3 5 6v5.5c0 4.3 2.9 7.7 7 9.5 4.1-1.8 7-5.2 7-9.5V6l-7-3Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </BaseIcon>
  );
}

// A-56 · 云端服务
export function CloudIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5Z" />
    </BaseIcon>
  );
}

// A-57 · 前往详情
export function ChevronRightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m9 6 6 6-6 6" />
    </BaseIcon>
  );
}

// A-58 · 更多操作
export function EllipsisIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </BaseIcon>
  );
}

// A-59 · 试听
export function PlayIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
    </BaseIcon>
  );
}

// A-60 · 图片预览
export function ImageIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4" />
    </BaseIcon>
  );
}
