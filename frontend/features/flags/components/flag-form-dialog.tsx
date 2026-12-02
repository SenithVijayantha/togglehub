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
import { flagForm, type Flag, type Values } from "../model";
import { suggestKey } from "@/features/environments/model";
import { useFlagMutation } from "../queries";

export function FlagFormDialog({
  projectId,
  flag,
  close,
}: {
  projectId: string;
  flag?: Flag;
  close: () => void;
}) {
  const mutation = useFlagMutation(projectId);
  const prefix = useId();
  const [customized, setCustomized] = useState(false);
  const submitting = useRef(false);
  const form = useForm<Values>({
    resolver: zodResolver(flagForm),
    defaultValues: {
      name: flag?.name ?? "",
      key: flag?.key ?? "",
      description: flag?.description ?? "",
    },
  });
  const busy = form.formState.isSubmitting;

  async function submit(values: Values) {
    if (submitting.current) return;
    submitting.current = true;
    try {
      if (flag) {
        const patch = changes(values, flag);
        if (Object.keys(patch).length)
          await mutation.mutateAsync({
            kind: "update",
            id: flag.id,
            values: patch,
          });
      } else {
        await mutation.mutateAsync({
          kind: "create",
          values: { ...values, description: values.description || null },
        });
      }
      toast.add({
        title: flag ? "Flag updated" : "Flag created",
      });
      close();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save flag";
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
        <DialogTitle>{flag ? "Edit flag metadata" : "Create flag"}</DialogTitle>
        <form
          className="grid gap-4"
          onSubmit={(event) => void form.handleSubmit(submit)(event)}
        >
          {(["name", "key", "description"] as const).map((field) => {
            const id = prefix + field;
            const error = form.formState.errors[field];
            const props = {
              id,
              ...form.register(field, {
                onChange: (event) => {
                  if (field === "key") setCustomized(!!event.target.value);
                  if (field === "name" && !flag && !customized)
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
                      name: "Flag name",
                      key: "Flag key",
                      description: "Description (optional)",
                    }[field]
                  }
                </FieldLabel>
                {field === "description" ? (
                  <Textarea {...props} rows={3} />
                ) : (
                  <Input {...props} readOnly={field === "key" && !!flag} />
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
              disabled={busy || (!!flag && !form.formState.isDirty)}
            >
              {busy ? "Saving…" : flag ? "Save changes" : "Create flag"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
