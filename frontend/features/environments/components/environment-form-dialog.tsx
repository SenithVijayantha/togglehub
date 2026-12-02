"use client";
import { useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api-client";
import { changes } from "@/features/projects/model";
import {
  environmentForm,
  suggestKey,
  type Environment,
  type Values,
} from "../model";
import { useEnvironmentMutation } from "../queries";

export function EnvironmentFormDialog({
  projectId,
  environment,
  close,
}: {
  projectId: string;
  environment?: Environment;
  close: () => void;
}) {
  const mutation = useEnvironmentMutation(projectId);
  const prefix = useId();
  const [customized, setCustomized] = useState(false);
  const submitting = useRef(false);
  const form = useForm<Values>({
    resolver: zodResolver(environmentForm),
    defaultValues: {
      name: environment?.name ?? "",
      key: environment?.key ?? "",
      description: environment?.description ?? "",
    },
  });
  const busy = form.formState.isSubmitting;

  async function submit(values: Values) {
    if (submitting.current) return;
    submitting.current = true;
    try {
      if (environment) {
        const patch = changes(values, environment);
        if (Object.keys(patch).length)
          await mutation.mutateAsync({
            kind: "update",
            id: environment.id,
            values: patch,
          });
      } else {
        await mutation.mutateAsync({
          kind: "create",
          values: { ...values, description: values.description || null },
        });
      }
      toast.add({
        title: environment ? "Environment updated" : "Environment created",
      });
      close();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save environment";
      const field =
        error instanceof ApiError &&
        (error.status === 409 ? "key" : error.fields?.find((f) => f in values));
      form.setError(
        field === "name" || field === "key" || field === "description"
          ? field
          : "root",
        { message },
      );
      toast.add({ title: message, type: "error" });
    } finally {
      submitting.current = false;
    }
  }
  
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting.current) close();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!busy}
      >
        <DialogTitle>
          {environment ? "Edit environment" : "Create environment"}
        </DialogTitle>
        <form className="grid gap-4" onSubmit={event => void form.handleSubmit(submit)(event)}>
          {(["name", "key", "description"] as const).map((field) => {
            const id = prefix + field;
            const error = form.formState.errors[field];
            const props = {
              id,
              ...form.register(field, {
                onChange: (event) => {
                  if (field === "key")
                    setCustomized(!!event.target.value);
                  if (field === "name" && !environment && !customized)
                    form.setValue("key", suggestKey(event.target.value), {
                      shouldValidate: form.formState.isSubmitted,
                    });
                },
              }),
              "aria-invalid": !!error,
              "aria-describedby": error ? id + "-error" : undefined,
            };
            return (
              <Field key={field}>
                <FieldLabel htmlFor={id}>
                  {
                    {
                      name: "Environment name",
                      key: "Environment key",
                      description: "Description (optional)",
                    }[field]
                  }
                </FieldLabel>
                {field === "description" ? (
                  <Textarea {...props} rows={3} />
                ) : (
                  <Input
                    {...props}
                    readOnly={field === "key" && !!environment}
                  />
                )}
                <FieldError id={id + "-error"}>{error?.message}</FieldError>
              </Field>
            );
          })}
          <FieldError>{form.formState.errors.root?.message}</FieldError>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || (!!environment && !form.formState.isDirty)}
            >
              {busy
                ? "Saving…"
                : environment
                  ? "Save changes"
                  : "Create environment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
