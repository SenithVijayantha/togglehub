import { Button } from "@/components/ui/button";
import {
  Pagination as PaginationNav,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import { pageSize } from "../queries";

interface Props {
  label?: string;
  page: number;
  count: number;
  pending: boolean;
  change: (page: number) => void;
  /** When the API reports totals, the control shows the exact page count and total records. */
  totalPages?: number;
  total?: number;
}
export function Pagination({
  page,
  count,
  pending,
  change,
  totalPages,
  total,
  label = "Project pages",
}: Props) {
  if (totalPages !== undefined) {
    return (
      <PaginationNav aria-label={label} className="border-t pt-3 text-xs">
        <PaginationContent className="w-full justify-between">
          <PaginationItem>
            <Button
              variant="outline"
              disabled={pending || page <= 1}
              onClick={() => change(page - 1)}
            >
              Previous
            </Button>
          </PaginationItem>
          <PaginationItem aria-current="page" className="tabular-nums">
            Page {page} of {Math.max(totalPages, 1)}
            {total !== undefined && ` · ${total.toLocaleString()} records`}
          </PaginationItem>
          <PaginationItem>
            <Button
              variant="outline"
              disabled={pending || page >= totalPages}
              onClick={() => change(page + 1)}
            >
              Next
            </Button>
          </PaginationItem>
        </PaginationContent>
      </PaginationNav>
    );
  }

  if (page === 1 && count < pageSize) return null;

  return (
    <PaginationNav aria-label={label} className="border-t pt-3 text-xs">
      <PaginationContent className="w-full justify-between">
        <PaginationItem>
          <Button
            variant="outline"
            disabled={pending || page === 1}
            onClick={() => change(page - 1)}
          >
            Previous
          </Button>
        </PaginationItem>
        <PaginationItem aria-current="page">Page {page}</PaginationItem>
        <PaginationItem>
          <Button
            variant="outline"
            disabled={pending || count < pageSize}
            onClick={() => change(page + 1)}
          >
            Next
          </Button>
        </PaginationItem>
      </PaginationContent>
    </PaginationNav>
  );
}
