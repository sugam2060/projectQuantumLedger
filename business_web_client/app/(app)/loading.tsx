import { TableSkeleton } from "@/components/shared/TableSkeleton";

export default function AppLoading() {
  return (
    <div className="p-gutter-lg">
      <TableSkeleton columns={4} />
    </div>
  );
}
