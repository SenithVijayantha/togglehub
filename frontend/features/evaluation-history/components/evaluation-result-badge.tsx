import { CircleCheck, CircleSlash } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { reasonInfo, type EvaluationReason } from "../model";

/** True and false are both successful outcomes. The label and icon carry the meaning, not the color. */
export function EvaluationResultBadge({ result }: { result: boolean }) {
  return result ? (
    <Badge
      variant="secondary"
      className="gap-1 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200"
    >
      <CircleCheck aria-hidden="true" />
      True
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1">
      <CircleSlash aria-hidden="true" />
      False
    </Badge>
  );
}

/** Shows the reason code recorded with the evaluation. The description explains the rule, not the current configuration. */
export function EvaluationReasonBadge({ reason }: { reason: EvaluationReason }) {
  const info = reasonInfo[reason];
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <Badge variant="outline" tabIndex={0} className="max-w-full font-normal" title={reason}>
              <span className="truncate">{info.label}</span>
            </Badge>
          }
        />
        <TooltipContent className="max-w-xs text-left">
          <span className="block font-mono">{reason}</span>
          <span className="block">{info.description}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
