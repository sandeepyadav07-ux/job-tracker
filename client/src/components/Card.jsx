import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export function CardView({ app, onEdit, onDelete, onHistory }) {
  return (
    <div className="rounded-lg border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{app.company}</p>
          <p className="truncate text-sm text-gray-600">{app.role}</p>
        </div>

        {onEdit && (
          <div className="flex shrink-0 gap-2 text-xs">
            <button
              onClick={() => onHistory(app)}
              className="text-gray-600 hover:underline"
            >
              History
            </button>
            <button
              onClick={() => onEdit(app)}
              className="text-blue-600 hover:underline"
            >
              Edit
            </button>
            <button
              onClick={() => onDelete(app)}
              className="text-red-600 hover:underline"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="mt-2 space-y-1 text-xs text-gray-500">
        {app.location && <p>Location: {app.location}</p>}
        {app.salary && <p>Salary: {app.salary}</p>}
        {app.appliedDate && (
          <p>Applied: {new Date(app.appliedDate).toLocaleDateString()}</p>
        )}
        {app.jobUrl && (
          <a
            href={app.jobUrl}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            Job link
          </a>
        )}
      </div>

      {app.notes && (
        <p className="mt-2 border-t pt-2 text-xs text-gray-600">{app.notes}</p>
      )}
    </div>
  );
}

export default function SortableCard({ app, onEdit, onDelete, onHistory }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: app.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="cursor-grab touch-none"
    >
      <CardView
        app={app}
        onEdit={onEdit}
        onDelete={onDelete}
        onHistory={onHistory}
      />
    </div>
  );
}
