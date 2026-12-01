import { Button } from "@/components/ui/button";
import { pageSize } from "../queries";

interface Props {
  page: number;
  count: number;
  pending: boolean;
  change: (page: number) => void;
}
export function Pagination({ page, count, pending, change }: Props) {
  if (page === 1 && count < pageSize) return null;

  return (
    <nav
      aria-label="Project pages"
      className="flex items-center justify-between gap-2 border-t pt-3 text-xs"
    >
      <Button
        variant="outline"
        disabled={pending || page === 1}
        onClick={() => change(page - 1)}
      >
        Previous
      </Button>
      <span>Page {page}</span>
      <Button
        variant="outline"
        disabled={pending || count < pageSize}
        onClick={() => change(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
