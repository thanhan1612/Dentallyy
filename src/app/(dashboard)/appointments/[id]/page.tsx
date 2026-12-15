"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { appointmentService } from "@/api/appointment";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingScreen } from "@/components/LoadingScreen/loading-screen";
import { formatDateToDisplay } from "@/utils/date-utils";
import { getStatusText } from "@/utils/status-text";

function relationName(value: unknown): string {
  if (!value) return "—";
  if (Array.isArray(value)) return relationName(value[0]);
  if (typeof value === "object" && "name" in value) {
    return String((value as { name?: string }).name || "—");
  }
  return "—";
}

function relationPhone(value: unknown): string {
  if (!value || Array.isArray(value) || typeof value !== "object") return "";
  const phone = (value as { phone?: string }).phone;
  return phone ? String(phone) : "";
}

function relationDuration(value: unknown): string {
  const service = Array.isArray(value) ? value[0] : value;
  if (!service || typeof service !== "object" || !("duration" in service)) return "";
  const duration = (service as { duration?: number | string }).duration;
  return duration ? `${duration} phút` : "";
}

export default function AppointmentDetailPage() {
  const params = useParams();
  const appointmentId = String(params.id || "");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["appointment", appointmentId],
    queryFn: () => appointmentService.getAppointmentById(appointmentId),
    enabled: Boolean(appointmentId),
    retry: false,
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" asChild>
          <Link href="/appointments">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">Chi tiết lịch hẹn</h1>
      </div>

      {isError || !data ? (
        <Card>
          <CardContent className="py-8 text-muted-foreground">
            Không tìm thấy lịch hẹn này.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{data.appointment_code || "Lịch hẹn"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Detail label="Bệnh nhân" value={relationName(data.patients)} />
            <Detail label="Số điện thoại" value={relationPhone(data.patients) || "—"} />
            <Detail label="Bác sĩ" value={relationName(data.staffManagement)} />
            <Detail
              label="Dịch vụ"
              value={[relationName(data.services), relationDuration(data.services)].filter((part) => part && part !== "—").join(" · ") || "—"}
            />
            <Detail label="Ngày" value={data.appointment_date ? formatDateToDisplay(data.appointment_date) : "—"} />
            <Detail label="Giờ" value={data.appointment_time_range || "—"} />
            <Detail label="Trạng thái" value={getStatusText(data.status)} />
            <Detail label="Chi nhánh" value={relationName(data.branch)} />
            <div className="sm:col-span-2">
              <Detail label="Ghi chú" value={data.notes || "Không có ghi chú"} />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
