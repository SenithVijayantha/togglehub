import { Badge } from "@/components/ui/badge";
import { environmentKind } from "../model";

const colors = {
  development: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  staging: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  production: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  custom: "",
};
export function EnvironmentBadge({ value }: { value: string }) {
  return (
    <Badge
      variant="secondary"
      title={value}
      className={"max-w-full font-mono " + colors[environmentKind(value)]}
    >
      <span className="truncate">{value}</span>
    </Badge>
  );
}
