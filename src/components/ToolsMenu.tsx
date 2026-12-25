import React from 'react';
import { TOOL_DEFINITIONS } from '../data/presets';
import { AppLanguage, ToolId } from '../types/wheel';
import { ToolIcon } from './ToolIcons';

interface ToolsMenuProps {
  activeTool: ToolId;
  language: AppLanguage;
  onSelectTool: (toolId: ToolId) => void;
  onOpenAllTools: () => void;
}

export const ToolsMenu: React.FC<ToolsMenuProps> = ({
  activeTool,
  language,
  onSelectTool,
  onOpenAllTools,
}) => {
  const col1 = TOOL_DEFINITIONS.filter((t) => t.column === 1);
  const col2 = TOOL_DEFINITIONS.filter((t) => t.column === 2);
  const col3 = TOOL_DEFINITIONS.filter((t) => t.column === 3);

  const renderItem = (tool: (typeof TOOL_DEFINITIONS)[number]) => {
    const isActive = tool.id === activeTool;
    return (
      <button
        key={tool.id}
        type="button"
        onClick={() => onSelectTool(tool.id)}
        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded text-left transition-colors cursor-pointer ${
          isActive
            ? 'bg-[#EEF5E7] text-[#245308] font-semibold'
            : 'text-[#1E231B] hover:bg-[#F4F7F1]'
        }`}
      >
        <span className="shrink-0">
          <ToolIcon toolId={tool.id} size={28} />
        </span>
        <span className="text-[14px] leading-snug">
          {language === 'km' ? tool.nameKm : tool.name}
        </span>
      </button>
    );
  };

  return (
    <div
      className="fixed md:absolute right-2 md:right-0 top-14 md:top-full mt-0 md:mt-1 w-[calc(100vw-16px)] md:w-[740px] max-w-[96vw] bg-white border border-[#D4DCD0] shadow-2xl p-5 z-50 max-h-[82vh] overflow-y-auto pw-scroll"
      role="dialog"
      aria-label="Picker Wheel Tools"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-1.5">
        <div className="space-y-1">{col1.map(renderItem)}</div>
        <div className="space-y-1">{col2.map(renderItem)}</div>
        <div className="space-y-1">{col3.map(renderItem)}</div>
      </div>

      <button
        type="button"
        onClick={onOpenAllTools}
        className="mt-5 w-full py-2.5 border border-[#7C8575] text-sm font-medium text-[#1E231B] hover:bg-[#F4F7F1] transition-colors cursor-pointer"
      >
        {language === 'km' ? 'ឧបករណ៍ទាំងអស់ (All Tools)' : 'All Tools'}
      </button>
    </div>
  );
};
