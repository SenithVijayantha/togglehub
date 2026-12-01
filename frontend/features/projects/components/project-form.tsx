"use client";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { useNotice } from "@/components/layout/notice";
import { projectForm, changes, type Project, type Values } from "../model";
import { useSaveProject } from "../queries";

export function ProjectForm({
  project,
  onSaved,
  onCancel,
}: {
  project?: Project;
  onSaved?: (project: Project) => void;
  onCancel?: () => void;
}) {
  const save = useSaveProject(project?.id),
    notify = useNotice(),
    busy = useRef(false);
  const form = useForm<Values>({
    resolver: zodResolver(projectForm),
    // A background refetch can update untouched fields while the user is editing.
    resetOptions: { keepDirtyValues: true },
    values: {
      name: project?.name ?? "",
      description: project?.description ?? "",
    },
  });
  const errors = form.formState.errors;

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) =>
        void form.handleSubmit(async (values) => {
          if (busy.current) return;
          busy.current = true;
          try {
            const patch = changes(values, project);
            if (!Object.keys(patch).length) {
              form.reset(values);
              return;
            }
            const saved = await save.mutateAsync(patch);
            form.reset({
              name: saved.name,
              description: saved.description ?? "",
            });
            notify(project ? "Project updated" : "Project created");
            onSaved?.(saved);
          } catch (error) {
            const field =
              error instanceof ApiError &&
              error.fields?.find((f) => f === "name" || f === "description");
            form.setError(
              field === "name" || field === "description" ? field : "root",
              {
                message:
                  error instanceof Error
                    ? error.message
                    : "Could not save project",
              },
            );
          } finally {
            busy.current = false;
          }
        })(event)
      }
    >
      {(["name", "description"] as const).map((key) => (
        <label key={key} className="grid gap-1.5 text-sm font-medium">
          {key === "name" ? "Project name" : "Description (optional)"}
          {key === "name" ? (
            <input
              {...form.register(key)}
              aria-invalid={!!errors[key]}
              className="border bg-background px-3 py-2"
            />
          ) : (
            <textarea
              {...form.register(key)}
              aria-invalid={!!errors[key]}
              rows={3}
              className="border bg-background px-3 py-2"
            />
          )}
          {errors[key] && (
            <span role="alert" className="text-destructive">
              {errors[key].message}
            </span>
          )}
        </label>
      ))}
      {errors.root && (
        <p role="alert" className="text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={save.isPending}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={
            form.formState.isSubmitting ||
            (!!project && !form.formState.isDirty)
          }
        >
          {save.isPending
            ? "Saving…"
            : project
              ? "Save changes"
              : "Create project"}
        </Button>
      </div>
    </form>
  );
}
