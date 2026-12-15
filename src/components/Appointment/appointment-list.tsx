import { DataTable } from "../Table/table-data";
import { getAppointmentColumns } from "@/table-setting/columns";

export function AppointmentList({ data }: any) {
  return (
    <div className="mt-4">
      <DataTable columns={getAppointmentColumns()} data={data} />
    </div>
  );
}
