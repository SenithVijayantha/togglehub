"use client";
import { useId, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { toast } from "@/components/ui/toast";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import { ErrorState } from "@/components/shared/error-state";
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
    id = useId(),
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

  const Footer = onCancel ? DialogFooter : "div";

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
            toast.add({
              title: project ? "Project updated" : "Project created",
            });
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
      {(["name", "description"] as const).map((key) => {
        const fieldId = id + "-" + key;
        const error = errors[key];
        const props = {
          ...form.register(key),
          id: fieldId,
          "aria-invalid": !!error,
          "aria-describedby": error ? fieldId + "-error" : undefined,
        };
        return (
          <Field key={key} data-invalid={!!error}>
            <FieldLabel htmlFor={fieldId}>
              {key === "name" ? "Project name" : "Description (optional)"}
            </FieldLabel>
            {key === "name" ? (
              <Input {...props} className="h-9" />
            ) : (
              <Textarea {...props} rows={3} />
            )}
            <FieldError id={fieldId + "-error"}>{error?.message}</FieldError>
          </Field>
        );
      })}
      {errors.root?.message && <ErrorState message={errors.root.message} />}
      <Footer className="flex justify-end gap-2">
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
      </Footer>
    </form>
  );
}
