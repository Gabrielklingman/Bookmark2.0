import React from 'react';
import { useDroppable } from '@dnd-kit/core';

const FolderItem = ({ folder, activeFolder, setActiveFolder, level = 0, onContextMenu, hasChildren, isExpanded, onToggleExpand }) => {
  const { isOver, setNodeRef } = useDroppable({
    id: folder.id,
    data: { type: 'folder', folderId: folder.id },
  });

  const isActive = activeFolder === folder.id;

  return (
    <button
      ref={setNodeRef}
      onClick={() => setActiveFolder(folder.id)}
      onContextMenu={(e) => onContextMenu(e, folder)}
      className={`w-full flex items-center gap-2 py-1.5 px-2 rounded-lg text-left font-medium transition duration-200
        ${isActive
          ? 'bg-gradient-to-r from-accent-start to-accent-end text-white shadow-md'
          : 'text-text-secondary hover:bg-gray-200'
        }
        ${isOver ? 'ring-2 ring-blue-500 ring-offset-2' : ''}
      `}
      style={{
        paddingLeft: `${(level * 16) + 12}px`, // Adjusted indentation
      }}
    >
      {hasChildren ? (
        <span
          className={`text-base transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} // Carrot icon size
          onClick={(e) => {
            e.stopPropagation(); // Prevent folder selection when clicking carrot
            onToggleExpand(folder.id);
          }}
        >
          ▶
        </span>
      ) : (
        <span className="w-[16px] inline-block"></span> // Spacer for alignment
      )}
      <span className="text-base">📁</span> {/* Folder icon size */}
      <span className="text-sm">{folder.name}</span> {/* Folder name font size */}
    </button>
  );
};

export default FolderItem;