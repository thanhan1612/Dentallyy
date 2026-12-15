"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import dayjs from "dayjs";

import { Button } from "@/components/ui/button";
import {
  Form,
} from "@/components/ui/form";
import { appointmentSchema } from "@/utils/validations";
import { AppointmentFormData } from "@/utils/validations";
import { useModal } from "@/contexts/modal-context";
import { serviceService } from "@/api/service";
import { appointmentService } from "@/api/appointment";
import { patientsService } from "@/api/patients";
import { generateNextCode } from "@/utils/generate-code";
import { useAuth } from "@/contexts/AuthContext";
import { doctorService } from "@/api/doctors";
import { LoadingScreen } from "@/components/LoadingScreen/loading-screen";
import { useQuery } from "@tanstack/react-query";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { authService } from "@/api/auth";
import { getRoleFromLabels } from "@/utils/role-from-label";

import { PatientSection } from "./components/PatientSection";
import { AppointmentSection } from "./components/AppointmentSection";
import { ConfirmationSection } from "./components/ConfirmationSection";
import {
  appointmentToInterval,
  DEFAULT_APPOINTMENT_MINUTES,
  findConflictingAppointments,
} from "@/lib/appointments/overlap";
import { requestServerConflictCheck } from "@/lib/appointments/request-conflict-check";

export const timeSlots = [
  { id: "1", time: "08:00" },
  { id: "2", time: "09:00" },
  { id: "3", time: "10:00" },
  { id: "4", time: "11:00" },
  { id: "5", time: "13:00" },
  { id: "6", time: "14:00" },
  { id: "7", time: "15:00" },
  { id: "8", time: "16:00" },
];

export function AppointmentCreateForm() {
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<{
    id: string;
    time: string;
  } | null>(null);
  const { closeModal, modalData } = useModal();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [allPatients, setAllPatients] = useState<any[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close popover when modal closes
  useEffect(() => {
    if (!modalData) {
      setPopoverOpen(false);
    }
  }, [modalData]);

  const userRole = user?.labels ? getRoleFromLabels(user?.labels) : user?.[0]?.role;
  const isBranchAdmin = userRole === "branch_admin";
  const isDoctor = userRole === "doctor";

  const useGetPatients = () => {
    return useQuery({
      queryKey: ["patient-documents", page, debouncedSearch],
      queryFn: async () => {
        setIsLoadingMore(true);
        try {
          const response = await patientsService.getPatientDocuments(
            undefined,
            20,
            (page - 1) * 20,
            debouncedSearch
          );

          if (page === 1) {
            setAllPatients(response?.data || []);
          } else {
            const newPatients = (response?.data || []).filter(
              (newPatient) =>
                !allPatients.some(
                  (existingPatient) => existingPatient.$id === newPatient.$id
                )
            );
            setAllPatients((prev) =>
              page === 1
                ? newPatients
                : [...prev, ...newPatients.filter((np: any) => !prev.some((p) => p.$id === np.$id))]
            );
          }

          setHasMore((response?.data || []).length === 20);
          return response;
        } finally {
          setIsLoadingMore(false);
        }
      },
      staleTime: 3000,
    });
  };
  // Reset page when search changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const useGetBranches = () => {
    return useQuery({
      queryKey: ["branch-documents"],
      queryFn: () => authService.fetchBranchDocuments(),
    });
  };

  const useGetDoctors = () => {
    return useQuery({
      queryKey: ["doctor-documents"],
      queryFn: async () => {
        if (isBranchAdmin || isDoctor) {
          return await doctorService.getDoctorDocuments({
            fieldId: "branch",
            value: user?.[0]?.branch?.$id,
          });
        }
        return await doctorService.getDoctorDocuments();
      },
    });
  };

  const useGetServices = () => {
    return useQuery({
      queryKey: ["service-documents"],
      queryFn: () => serviceService.getServiceDocuments(undefined, 100),
    });
  };

  const { data: patients } = useGetPatients();
  const { data: branches, isLoading: isLoadingBranches } = useGetBranches();
  const { data: doctors, isLoading: isLoadingDoctors } = useGetDoctors();
  const { data: services, isLoading: isLoadingServices } = useGetServices();

  const isLoading =
    isLoadingBranches ||
    isLoadingDoctors ||
    isLoadingServices;

  const isEditMode = !!modalData?.appointmentId;
  const title = isEditMode ? "Chỉnh Sửa Lịch Hẹn" : "Tạo Lịch Hẹn Mới";
  const description = isEditMode
    ? "Chỉnh sửa thông tin lịch hẹn. Nhấn lưu khi hoàn tất."
    : "Nhập thông tin lịch hẹn mới. Nhấn lưu khi hoàn tất.";

  const form = useForm<AppointmentFormData>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      patientType: "existing",
      patientId: "",
      date: new Date(),
      time: "",
      serviceId: "",
      doctorId: "",
      branchId: "",
      notes: "",
    },
  });

  const selectedDate = form.watch("date");
  const selectedTime = form.watch("time");
  const selectedServiceId = form.watch("serviceId");
  const selectedDoctorId = form.watch("doctorId");
  const scheduleDate = selectedDate ? dayjs(selectedDate).format("YYYY-MM-DD") : "";

  const serviceList = Array.isArray(services) ? services : services?.data ?? [];

  const { data: dayAppointments = [] } = useQuery({
    queryKey: ["appointment-conflicts", selectedDoctorId, scheduleDate],
    queryFn: () => appointmentService.fetchAppointmentsForSchedule(selectedDoctorId, scheduleDate),
    enabled: Boolean(selectedDoctorId && scheduleDate),
  });

  const selectedDuration = Number(selectedService?.duration) || DEFAULT_APPOINTMENT_MINUTES;

  const suggestedTimes = useMemo(() => {
    if (!selectedDate || !selectedDoctorId || !selectedServiceId) return [];
    const intervals = dayAppointments.map(appointmentToInterval);
    const now = new Date();
    const isToday = dayjs(selectedDate).isSame(now, "day");
    return timeSlots.map((slot) => {
      let isPastTime = false;
      if (isToday) {
        const [hours, minutes] = slot.time.split(":").map(Number);
        isPastTime = hours < now.getHours() || (hours === now.getHours() && minutes <= now.getMinutes());
      }
      const conflict = findConflictingAppointments(slot.time, selectedDuration, intervals);
      return { id: slot.id, time: slot.time, isBooked: conflict.length > 0 || isPastTime };
    });
  }, [selectedDate, selectedDoctorId, selectedServiceId, selectedDuration, dayAppointments]);

  // Update selected service when serviceId changes
  const onServiceChange = useCallback((serviceId: string) => {
    const service = serviceList.find((s: { $id?: string }) => s?.$id === serviceId);
    setSelectedService(service);
    form.setValue("serviceId", serviceId);
    // Reset time selection when service changes
    setSelectedTimeSlot(null);
    form.setValue("time", "");
  }, [serviceList, form]);

  // Update selected doctor when doctorId changes
  const onDoctorChange = useCallback((doctorId: string) => {
    const doctor = doctors?.data?.find((d: any) => d?.$id === doctorId);
    setSelectedDoctor(doctor);
    form.setValue("doctorId", doctorId);
    // Reset time selection when doctor changes
    setSelectedTimeSlot(null);
    form.setValue("time", "");
  }, [doctors, form]);

  useEffect(() => {
    if (!selectedTimeSlot) return;
    const slot = suggestedTimes.find((item) => item.time === selectedTimeSlot.time);
    if (slot?.isBooked) {
      setSelectedTimeSlot(null);
      form.setValue("time", "");
    }
  }, [suggestedTimes, selectedTimeSlot, form]);

  // Update selected branch when branchId changes
  const onBranchChange = useCallback((branchId: string) => {
    const branch = branches?.find((b: any) => b?.$id === branchId);
    setSelectedBranch(branch);
    form.setValue("branchId", branchId);
    // Reset doctor selection when branch changes
    setSelectedDoctor(null);
    form.setValue("doctorId", "");
  }, [branches, form]);

  const fetchMorePatients = useCallback(() => {
    if (!isLoadingMore) {
      setPage((prev) => prev + 1);
    }
  }, [isLoadingMore]);

  const onSubmit = async (data: AppointmentFormData) => {
    try {
      setIsSaving(true);
      // Check if time slot is selected
      if (!selectedTimeSlot) {
        form.setError("time", {
          type: "manual",
          message: "Vui lòng chọn thời gian khám",
        });
        return;
      }

      let patientId = data.patientId;
      const dateStr = dayjs(data.date).format("YYYY-MM-DD");
      const duration = Number(selectedService?.duration) || DEFAULT_APPOINTMENT_MINUTES;
      const freshAppointments = await appointmentService.fetchAppointmentsForSchedule(
        data.doctorId,
        dateStr
      );
      const localConflict = findConflictingAppointments(
        selectedTimeSlot.time,
        duration,
        freshAppointments.map(appointmentToInterval)
      );
      if (localConflict.length > 0) {
        form.setError("time", {
          type: "manual",
          message: "Khung giờ này trùng lịch hẹn khác của bác sĩ.",
        });
        return;
      }
      const serverCheck = await requestServerConflictCheck({
        doctorId: data.doctorId,
        date: dateStr,
        time: selectedTimeSlot.time,
        durationMinutes: duration,
      });
      if (serverCheck === "conflict") {
        form.setError("time", {
          type: "manual",
          message: "Khung giờ này trùng lịch hẹn khác của bác sĩ.",
        });
        return;
      }

      // If it's a new patient, create patient first
      if (data.patientType === "new") {
        const newPatientCode = generateNextCode({
          prefix: "P",
          length: 3,
          existingCodes: [String(patients?.highestCode ?? 0)],
        });

        // Create new patient
        const patientPayload = {
          name: data.patientName,
          phone: data.patientPhone,
          email: data.patientEmail,
          patient_code: newPatientCode,
          isDeleted: false,
        };

        const patientResponse = await patientsService.createPatientDocument(
          patientPayload
        );
        patientId = patientResponse?.$id;
      }

      const existingAppointments = await appointmentService.fetchAppointmentDocuments(undefined, 200);
      const appointmentCodes =
        existingAppointments?.data?.map((appointment) => String(appointment.appointment_code ?? "")) || [];
      const appointmentCode = generateNextCode({
        prefix: "APP",
        length: 2,
        existingCodes: appointmentCodes,
      });

      const appointmentPayload = {
        appointment_code: appointmentCode,
        appointment_date: dayjs(data.date).format("YYYY-MM-DD"),
        appointment_time_range: selectedTimeSlot?.time,
        services: [data.serviceId],
        staffManagement: [data.doctorId],
        patients: patientId,
        status: "waiting",
        notes: data.notes || "",
        branch: data.branchId,
      };

      await appointmentService.createAppointmentDocuments(appointmentPayload);

      if (modalData?.[0]?.onSuccess) {
        modalData[0].onSuccess(true);
      }
      closeModal();
    } catch (error) {
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {isLoading && <LoadingScreen />}
      <div className="flex flex-col gap-2">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-6 max-h-[calc(100vh-350px)] overflow-y-auto pr-2"
        >
          <PatientSection
            form={form}
            allPatients={allPatients}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            fetchMorePatients={fetchMorePatients}
            selectedPatient={selectedPatient}
            setSelectedPatient={setSelectedPatient}
            popoverOpen={popoverOpen}
            setPopoverOpen={setPopoverOpen}
          />

          <AppointmentSection
            form={form}
            branches={branches || []}
            doctors={doctors || []}
            services={serviceList}
            selectedDoctor={selectedDoctor}
            selectedService={selectedService}
            selectedTimeSlot={selectedTimeSlot}
            setSelectedTimeSlot={setSelectedTimeSlot}
            suggestedTimes={suggestedTimes}
            onBranchChange={onBranchChange}
            onDoctorChange={onDoctorChange}
            onServiceChange={onServiceChange}
            selectedBranch={selectedBranch}
          />

          <ConfirmationSection
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            selectedService={selectedService}
            selectedDoctor={selectedDoctor}
          />
        </form>

        <div className="flex justify-end gap-2 mt-4 pt-4">
          <Button
            type="button"
            variant="outline"
            className="border-sidebar-border"
            onClick={closeModal}
            disabled={isSaving}
          >
            Hủy
          </Button>
          <Button
            type="button"
            className="border-sidebar-border"
            onClick={form.handleSubmit(onSubmit)}
            disabled={isSaving}
          >
            {isSaving ? "Đang lưu..." : "Lưu"}
          </Button>
        </div>
      </Form>
    </>
  );
}
