"use client";

import { TableAction, TableActions } from "@/components/Table/table-actions";
import { Edit, PencilLine, Power } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { doctorService } from "@/api/doctors";

export const useStaffTableActions = () => {
  const queryClient = useQueryClient();

  const handleActiveAccount = async (data: { $id?: string }) => {
    if (!data?.$id) return;
    try {
      await doctorService.updateDoctorDocuments(data.$id, { active: true });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
    } catch {
      throw new Error("Có lỗi xảy ra khi kích hoạt tài khoản");
    }
  };

  const handleDeactivateAccount = async (data: { $id?: string }) => {
    if (!data?.$id) return;
    try {
      await doctorService.updateDoctorDocuments(data.$id, { active: false });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
    } catch {
      throw new Error("Có lỗi xảy ra khi đóng tài khoản");
    }
  };

  const staffTableActions: TableAction[] = [
    {
      label: "Kích hoạt tài khoản",
      icon: <Power className="h-4 w-4" />,
      actionType: "basic",
      onClick: (data) => handleActiveAccount(data),
      className: (data) => (data.active === true ? "hidden" : ""),
    },
    {
      label: "Đóng tài khoản",
      icon: <Power className="h-4 w-4" />,
      actionType: "basic",
      onClick: (data) => handleDeactivateAccount(data),
      className: (data) => (data.active === false ? "hidden" : ""),
    },
    {
      label: "Chỉnh sửa",
      icon: <Edit className="h-4 w-4" />,
      actionType: "basic",
      onClick: () => {
        console.log("Chỉnh sửa");
      },
    },
    {
      label: "Đổi mật khẩu",
      icon: <PencilLine className="h-4 w-4" />,
      actionType: "basic",
      onClick: () => {
        console.log("Chỉnh sửa");
      },
    },
  ];
  return staffTableActions;
};

export function StaffRowActions({ data }: { data: { $id?: string; active?: boolean } }) {
  const actions = useStaffTableActions();
  return <TableActions data={data} actions={actions} />;
}
