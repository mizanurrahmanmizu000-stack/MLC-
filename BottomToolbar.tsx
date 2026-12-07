import React from 'react';
import {
  Activity,
  AudioLines,
  Captions,
  ChevronLeft,
  Copy,
  Crop,
  Eraser,
  FileText,
  Film,
  Gauge,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  Palette,
  Ratio,
  Replace,
  Scissors,
  Sliders,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  UserCheck,
  Volume2,
  Wand2,
  Waves,
} from 'lucide-react';
import type {
  AudioLayerToolId,
  RootToolTabId,
  TimelineLayerFocus,
  VideoLayerToolId,
} from '../types/studio';

interface BottomToolbarProps {
  layerFocus: TimelineLayerFocus;
  activeRootTab: RootToolTabId;
  activeAudioTool: AudioLayerToolId;
  activeVideoTool: VideoLayerToolId;
  onExitLayerFocus: () => void;
  onSelectRootTab: (tab: RootToolTabId) => void;
  onSelectAudioTool: (tool: AudioLayerToolId) => void;
  onSelectVideoTool: (tool: VideoLayerToolId) => void;
}

const ROOT_ITEMS: {
  id: RootToolTabId;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}[] = [
  { id: 'edit', label: 'Edit', icon: Scissors },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'effect', label: 'Effect', icon: Sparkles },
  { id: 'caption', label: 'Caption', icon: Captions },
  { id: 'filter', label: 'Filter', icon: Palette },
  { id: 'adjust', label: 'Adjust', icon: Sliders },
  { id: 'sticker', label: 'Sticker', icon: Sticker },
  { id: 'transcript', label: 'Transcript', icon: FileText },
  { id: 'aspect-ratio', label: 'Aspect Ratio', icon: Ratio },
  { id: 'background', label: 'Background', icon: ImageIcon },
];

const AUDIO_LAYER_ITEMS: {
  id: AudioLayerToolId;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}[] = [
  { id: 'record', label: 'Record', icon: Mic },
  { id: 'speed', label: 'Speed', icon: Gauge },
  { id: 'volume', label: 'Volume', icon: Volume2 },
  { id: 'duplicate', label: 'Duplicate', icon: Copy },
  { id: 'delete', label: 'Delete', icon: Trash2 },
  { id: 'beats', label: 'Beats', icon: Activity },
  { id: 'fade', label: 'Fade', icon: AudioLines },
  { id: 'isolate-voice', label: 'Isolate voice', icon: UserCheck },
  { id: 'audio-effect', label: 'Audio effect', icon: Waves },
  { id: 'enhance-voice', label: 'Enhance voice', icon: Wand2 },
  { id: 'reduce-noise', label: 'Reduce noise', icon: Eraser },
  { id: 'transcript', label: 'Transcript', icon: FileText },
];

const VIDEO_LAYER_ITEMS: {
  id: VideoLayerToolId;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}[] = [
  { id: 'animation', label: 'Animation', icon: Film },
  { id: 'effect', label: 'Effect', icon: Sparkles },
  { id: 'split', label: 'Split', icon: Scissors },
  { id: 'delete', label: 'Delete', icon: Trash2 },
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'duplicate', label: 'Duplicate', icon: Copy },
  { id: 'replace', label: 'Replace', icon: Replace },
  { id: 'overlay', label: 'Overlay', icon: Layers },
  { id: 'adjust', label: 'Adjust', icon: Sliders },
  { id: 'filter', label: 'Filter', icon: Palette },
  { id: 'retouch', label: 'Retouch', icon: Wand2 },
  { id: 'video-quality', label: 'Video quality', icon: Gauge },
  { id: 'remove-background', label: 'Remove background', icon: Eraser },
  { id: 'change-background', label: 'Change background', icon: ImageIcon },
];

export const BottomToolbar: React.FC<BottomToolbarProps> = ({
  layerFocus,
  activeRootTab,
  activeAudioTool,
  activeVideoTool,
  onExitLayerFocus,
  onSelectRootTab,
  onSelectAudioTool,
  onSelectVideoTool,
}) => {
  return (
    <div
      role="toolbar"
      aria-label={
        layerFocus === 'audio'
          ? 'Audio layer tools'
          : layerFocus === 'video'
            ? 'Video layer tools'
            : 'Editor toolbar'
      }
      className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/8 bg-[#12100E] px-2 py-1.5 scrollbar-none"
    >
      {layerFocus !== 'root' && (
        <button
          type="button"
          onClick={onExitLayerFocus}
          aria-label="Back to main toolbar"
          className="flex h-12 w-10 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border border-white/10 bg-[#1B1815] text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/50"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="text-[9px] font-medium">Back</span>
        </button>
      )}

      {layerFocus === 'root' &&
        ROOT_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRootTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectRootTab(item.id)}
              aria-pressed={active}
              className={`flex h-12 min-w-[66px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#B5ABA0] hover:bg-white/5 hover:text-[#F4EFEA]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}

      {layerFocus === 'audio' &&
        AUDIO_LAYER_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeAudioTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectAudioTool(item.id)}
              aria-pressed={active}
              className={`flex h-12 min-w-[70px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#B5ABA0] hover:bg-white/5 hover:text-[#F4EFEA]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}

      {layerFocus === 'video' &&
        VIDEO_LAYER_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeVideoTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectVideoTool(item.id)}
              aria-pressed={active}
              className={`flex h-12 min-w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#B5ABA0] hover:bg-white/5 hover:text-[#F4EFEA]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
    </div>
  );
};
