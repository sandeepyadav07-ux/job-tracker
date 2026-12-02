import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import SortableCard from "./Card";

export default function Column({ status, cards, onAdd, onEdit, onDelete }) {
  // Makes the whole column a place where cards can be dropped
  const { setNodeRef, isOver } = useDroppable({ id: status.key });

  return (
    <div className="w-72 shrink-0 rounded-xl bg-gray-200 p-3">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">
          {status.label}{" "}
          <span className="text-sm font-normal text-gray-500">
            ({cards.length})
          </span>
        </h2>
        <button
          onClick={() => onAdd(status.key)}
          className="rounded bg-white px-2 text-lg leading-6 hover:bg-gray-100"
          title="Add application"
        >
          +
        </button>
      </div>

      <SortableContext
        items={cards.map((c) => c.id)}
        strategy={verticalListSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`min-h-24 space-y-2 rounded ${isOver ? "bg-gray-300" : ""}`}
        >
          {cards.map((app) => (
            <SortableCard
              key={app.id}
              app={app}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}