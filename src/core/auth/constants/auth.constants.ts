export const LOCAL_ROLES = ["student", "faculty", "warden", "alumni", "superadmin"] as const;

export const LOCAL_JWT_ROLE: Record<(typeof LOCAL_ROLES)[number], string> = {
  student: "STUDENT",
  faculty: "FACULTY",
  warden: "WARDEN",
  alumni: "ALUMNI",
  superadmin: "SUPER_ADMIN",
};
