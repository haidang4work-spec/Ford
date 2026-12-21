'use client';

import { useId, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type PointerSensorOptions,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Props<T> {
  items: T[];
  getId: (item: T) => string;
  onReorder: (next: T[]) => void;
  /** `handle` là nút kéo, đặt ở đâu trong mục cũng được. */
  renderItem: (item: T, handle: ReactNode) => ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Chuột/bút dùng PointerSensor; ngón tay để TouchSensor xử lý (giữ ~200ms mới kéo),
 * nếu không PointerSensor sẽ bắt luôn cả thao tác chạm.
 */
class MouseOrPenSensor extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (event: ReactPointerEvent, options: PointerSensorOptions) =>
        event.nativeEvent.pointerType !== 'touch' && PointerSensor.activators[0].handler(event, options),
    },
  ];
}

const instructions = {
  draggable:
    'Nhấn phím cách hoặc Enter để chọn mục. Dùng phím mũi tên để di chuyển, nhấn phím cách hoặc Enter lần nữa để thả, nhấn Esc để hủy.',
};

function announcements(ids: string[]): Announcements {
  const pos = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1;
  return {
    onDragStart: ({ active }) => `Đã chọn mục ở vị trí ${pos(active.id)} trên ${ids.length}.`,
    onDragOver: ({ over }) => (over ? `Đang ở vị trí ${pos(over.id)} trên ${ids.length}.` : 'Ngoài danh sách.'),
    onDragEnd: ({ over }) => (over ? `Đã thả ở vị trí ${pos(over.id)} trên ${ids.length}.` : 'Đã thả.'),
    onDragCancel: () => 'Đã hủy kéo.',
  };
}

/** Danh sách kéo thả để sắp xếp (chuột, cảm ứng, bàn phím). */
export function SortableList<T>({ items, getId, onReorder, renderItem, disabled = false, className = 'flex flex-col gap-3' }: Props<T>) {
  const contextId = useId();
  const ids = items.map(getId);
  const sensors = useSensors(
    useSensor(MouseOrPenSensor),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(items, from, to));
  }

  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ screenReaderInstructions: instructions, announcements: announcements(ids) }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={disabled}>
        <ul className={className}>
          {items.map((item, i) => (
            <SortableItem key={ids[i]} id={ids[i]} disabled={disabled}>
              {(handle) => renderItem(item, handle)}
            </SortableItem>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({ id, disabled, children }: { id: string; disabled: boolean; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label="Kéo để sắp xếp"
      disabled={disabled}
      className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-ford active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="currentColor">
        <circle cx="7" cy="5" r="1.5" />
        <circle cx="13" cy="5" r="1.5" />
        <circle cx="7" cy="10" r="1.5" />
        <circle cx="13" cy="10" r="1.5" />
        <circle cx="7" cy="15" r="1.5" />
        <circle cx="13" cy="15" r="1.5" />
      </svg>
    </button>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative ${isDragging ? 'z-10 opacity-80 shadow-lg' : ''}`}
    >
      {children(handle)}
    </li>
  );
}
