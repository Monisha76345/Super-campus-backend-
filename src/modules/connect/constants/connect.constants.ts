import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { ClubStatus } from "../entity/enums/club-status.enum";
import type { ClubSeed, PlacementAdminProfile } from "../types/connect.types";

export const EVENT_MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const EVENT_TIME_LOCALE = "en-US";

export const DEFAULT_INITIALS = "U";
export const INITIALS_LENGTH = 2;
export const SHORT_ID_LENGTH = 8;
export const CLUB_ID_PREFIX = "club";
export const ACHIEVEMENT_ID_PREFIX = "ach";

export const DEFAULT_PROGRAM = "Bachelor of Technology";
export const SYSTEM_CREATOR_ID = "system";

export const DEFAULT_ACHIEVEMENT_BADGE = "Milestone 🏆";
export const DEFAULT_ACHIEVEMENT_DATE = "2026";
export const ACHIEVEMENT_BULLET_PATTERN = /^[•\-\*]\s*/;

export const JOINED_MEMBER_FALLBACK_NAME = "Student";
export const JOINED_MEMBER_ROLE = "Active Member";
export const JOINED_MEMBER_DEPARTMENT = "Engineering";
export const DEFAULT_MEMBER_BATCH = "2024";
export const CLUB_FOUNDER_ROLE = "Club Founder & Lead";
export const CLUB_FOUNDER_DEFAULT_DEPARTMENT = "Campus";
export const CLUB_FOUNDER_FALLBACK_NAME = "Campus Lead";
export const NEW_CLUB_MEMBER_COUNT = 1;

export const MEMBER_ROLE_FILTER_ALL = "all";
export const MEMBER_BATCH_FILTER_ALL = ["all", "all batches"];
export const PLACEMENT_ADMIN_ROLES = [DirectoryRole.SUPER_ADMIN, DirectoryRole.CAMPUS_ADMIN, DirectoryRole.FACULTY];
export const PLACEMENT_ADMIN_LOOKUP_LIMIT = 5;

export const DEFAULT_PLACEMENT_ADMIN: PlacementAdminProfile = {
  id: "22222222-2222-4222-8222-222222222224",
  fullName: "Placement & Career Cell",
  role: "CAMPUS_ADMIN",
  photoKey: null,
  email: "campus.admin@nmit.ac.in",
};
export const SYSTEM_CREATOR_ROLE = "CAMPUS_ADMIN";
export const RECRUITER_ROLE = "Recruiter";
export const RECRUITER_NAME_SUFFIX = "Recruiter";
export const CAMPUS_RECRUITER_NAME = "Campus Recruiter";
export const SKILLS_SECTION_HEADING = "Skills & Eligibility:";

export const UNKNOWN_ACTOR_NAME = "Someone";
export const CONNECT_NOTIFICATION_SCREEN = "connect";

export const CONNECT_MESSAGES = {
  INVALID_EVENT_START: "Invalid event start date/time",
  INVALID_EVENT_END: "Invalid event end date/time",
  EVENT_END_BEFORE_START: "Event end time must be after start time",
  CLUB_NOT_FOUND: "Club not found",
  MEMBER_NOT_FOUND: "Member not found",
  CANNOT_CONNECT_SELF: "You cannot connect with yourself",
  TARGET_MEMBER_NOT_FOUND: "Target member does not exist",
  CONNECTION_REQUEST_NOT_FOUND: "Connection request not found",
  NOT_CONNECTION_RECIPIENT: "You are not the recipient of this connection request",
  ALREADY_CONNECTED: "Already connected",
  REQUEST_ALREADY_PENDING: "Connection request already pending",
  REQUEST_SENT: "Connection request sent",
  REQUEST_ACCEPTED: "Connection accepted!",
  REQUEST_DECLINED: "Connection declined",
  NEW_REQUEST_TITLE: "New connection request",
  REQUEST_ACCEPTED_TITLE: "Connection accepted",
};

export const CONNECT_API_DOCS = {
  VALIDATION_FAILED: "The request body or parameters failed validation",
  INVALID_PAGINATION: "page or limit is not a whole number in range, or an unknown query parameter was sent",
  INVALID_OPPORTUNITY_QUERY: "type is not INTERNSHIP or JOB, page or limit is out of range, or an unknown query parameter was sent",
  INVALID_MEMBER_QUERY: "role, batch, or q is not text, page or limit is out of range, or an unknown query parameter was sent",
  INVALID_EVENT_TIMES: "Validation failed, the event start or end time is invalid, or the end is not after the start",
  CLUB_NOT_FOUND: "The club does not exist",
  MEMBER_NOT_FOUND: "The member does not exist",
  CANNOT_CONNECT: "The caller tried to connect with themselves, or validation failed",
  NOT_RECIPIENT: "The caller is not the recipient of the request, or validation failed",
  REQUEST_NOT_FOUND: "The connection request does not exist",
  SERVER_ERROR: "Unexpected server error",
};

export const DEFAULT_CLUBS: ClubSeed[] = [
  {
    id: "club-gdsc-01",
    name: "Google Developer Student Club (GDSC)",
    category: "Technical",
    description: "Google Developer Student Club is a university-based community group for students interested in Google developer technologies. Students grow their knowledge in a peer-to-peer learning environment and build solutions for local businesses and their community.",
    leadUserId: "lead-gdsc-01",
    leadName: "Ananya Sharma",
    meetingSchedule: "Wednesdays & Saturdays · 4:30 PM",
    roomOrVenue: "CS Seminar Hall 3, Academic Block 2",
    contactEmail: "gdsc@campus.edu",
    memberCount: 84,
    bannerKey: "gdsc-banner",
    status: ClubStatus.ACTIVE,
    createdBy: "system",
    membersData: [
      { userId: "mem-gdsc-01", fullName: "Ananya Sharma", clubRole: "President & GDSC Lead", department: "Computer Science", batch: "2023-2027", usn: "1NT23CS018", initials: "AS", isLead: true },
      { userId: "mem-gdsc-02", fullName: "Rohan Verma", clubRole: "Technical Lead", department: "Information Science", batch: "2023-2027", usn: "1NT23IS045", initials: "RV", isLead: true },
      { userId: "mem-gdsc-03", fullName: "Sneha Kulkarni", clubRole: "Event & Operations Lead", department: "AI & Machine Learning", batch: "2024-2028", usn: "1NT24AI012", initials: "SK", isLead: false },
      { userId: "mem-gdsc-04", fullName: "Aditya Rao", clubRole: "Cloud & DevOps Head", department: "Computer Science", batch: "2023-2027", usn: "1NT23CS009", initials: "AR", isLead: false },
      { userId: "mem-gdsc-05", fullName: "Priya Nair", clubRole: "UI/UX Design Lead", department: "Electronics & Comm", batch: "2024-2028", usn: "1NT24EC033", initials: "PN", isLead: false },
      { userId: "mem-gdsc-06", fullName: "Vikram Patel", clubRole: "Mobile Development Lead", department: "Computer Science", batch: "2023-2027", usn: "1NT23CS098", initials: "VP", isLead: false },
      { userId: "mem-gdsc-07", fullName: "Meera Joshi", clubRole: "Active Member", department: "Data Science", batch: "2024-2028", usn: "1NT24DS015", initials: "MJ", isLead: false },
      { userId: "mem-gdsc-08", fullName: "Varun Bhat", clubRole: "Active Member", department: "Mechanical Engg", batch: "2023-2027", usn: "1NT23ME021", initials: "VB", isLead: false },
    ],
  },
  {
    id: "club-ieee-02",
    name: "IEEE Student Branch",
    category: "Research & Innovation",
    description: "The IEEE Student Branch fosters technological innovation and excellence for the benefit of humanity. Organizes research paper symposia, robotics bootcamps, international hackathons, and semiconductor design workshops.",
    leadUserId: "lead-ieee-02",
    leadName: "Karthik Sundaram",
    meetingSchedule: "Thursdays · 4:00 PM",
    roomOrVenue: "Advanced VLSI Lab, Room 402",
    contactEmail: "ieee.branch@campus.edu",
    memberCount: 65,
    bannerKey: "ieee-banner",
    status: ClubStatus.ACTIVE,
    createdBy: "system",
    membersData: [
      { userId: "mem-ieee-01", fullName: "Karthik Sundaram", clubRole: "Chairperson", department: "Electronics & Comm", batch: "2023-2027", usn: "1NT23EC042", initials: "KS", isLead: true },
      { userId: "mem-ieee-02", fullName: "Divya Prakash", clubRole: "Vice Chairperson", department: "Electrical & Electronics", batch: "2023-2027", usn: "1NT23EE015", initials: "DP", isLead: true },
      { userId: "mem-ieee-03", fullName: "Rahul Shenoy", clubRole: "Secretary & Webmaster", department: "Computer Science", batch: "2024-2028", usn: "1NT24CS082", initials: "RS", isLead: false },
      { userId: "mem-ieee-04", fullName: "Naveen Hegde", clubRole: "Treasurer", department: "Electronics & Comm", batch: "2023-2027", usn: "1NT23EC029", initials: "NH", isLead: false },
      { userId: "mem-ieee-05", fullName: "Shweta Rao", clubRole: "Women in Engineering Lead", department: "Information Science", batch: "2024-2028", usn: "1NT24IS037", initials: "SR", isLead: false },
      { userId: "mem-ieee-06", fullName: "Arjun Das", clubRole: "Active Member", department: "Robotics Engg", batch: "2024-2028", usn: "1NT24RB004", initials: "AD", isLead: false },
    ],
  },
  {
    id: "club-rotaract-03",
    name: "Rotaract Club of Campus",
    category: "Social & Leadership",
    description: "Rotaract brings together students to exchange ideas with leaders in the community, develop leadership and professional skills, and have fun through service. Drives blood donation camps, clean campus drives, and orphanage mentoring programs.",
    leadUserId: "lead-rotaract-03",
    leadName: "Tanvi Kulkarni",
    meetingSchedule: "Fridays · 4:15 PM",
    roomOrVenue: "Student Center Amphitheater",
    contactEmail: "rotaract@campus.edu",
    memberCount: 92,
    bannerKey: "rotaract-banner",
    status: ClubStatus.ACTIVE,
    createdBy: "system",
    membersData: [
      { userId: "mem-rot-01", fullName: "Tanvi Kulkarni", clubRole: "Club President", department: "Management Studies", batch: "2023-2027", usn: "1NT23MB011", initials: "TK", isLead: true },
      { userId: "mem-rot-02", fullName: "Yashaswini M", clubRole: "Community Service Director", department: "Civil Engineering", batch: "2023-2027", usn: "1NT23CV022", initials: "YM", isLead: true },
      { userId: "mem-rot-03", fullName: "Nihal Gowda", clubRole: "Youth Service Lead", department: "Computer Science", batch: "2024-2028", usn: "1NT24CS056", initials: "NG", isLead: false },
      { userId: "mem-rot-04", fullName: "Pooja Deshpande", clubRole: "Club Secretary", department: "Information Science", batch: "2024-2028", usn: "1NT24IS023", initials: "PD", isLead: false },
      { userId: "mem-rot-05", fullName: "Chetan Kumar", clubRole: "Treasurer", department: "Mechanical Engg", batch: "2023-2027", usn: "1NT23ME034", initials: "CK", isLead: false },
    ],
  },
  {
    id: "club-robotics-04",
    name: "Robotics & Automation Society (RAS)",
    category: "Hardware & Robotics",
    description: "Hands-on robotics lab community focused on autonomous drones, rover design, IoT microcontrollers, ROS2 navigation, and national combat robotics competitions.",
    leadUserId: "lead-robotics-04",
    leadName: "Darshan Gowda",
    meetingSchedule: "Tuesdays & Fridays · 5:00 PM",
    roomOrVenue: "Tinkering & Mechatronics Lab, Mechanical Block",
    contactEmail: "robotics.ras@campus.edu",
    memberCount: 58,
    bannerKey: "robotics-banner",
    status: ClubStatus.ACTIVE,
    createdBy: "system",
    membersData: [
      { userId: "mem-rob-01", fullName: "Darshan Gowda", clubRole: "President & Hardware Lead", department: "Mechanical Engg", batch: "2023-2027", usn: "1NT23ME008", initials: "DG", isLead: true },
      { userId: "mem-rob-02", fullName: "Sanjana R", clubRole: "Firmware & Embedded Lead", department: "Electronics & Comm", batch: "2023-2027", usn: "1NT23EC067", initials: "SR", isLead: true },
      { userId: "mem-rob-03", fullName: "Abhishek Nayak", clubRole: "CAD & Structural Lead", department: "Mechanical Engg", batch: "2024-2028", usn: "1NT24ME003", initials: "AN", isLead: false },
      { userId: "mem-rob-04", fullName: "Tejaswini Rao", clubRole: "Computer Vision Lead", department: "AI & Machine Learning", batch: "2023-2027", usn: "1NT23AI024", initials: "TR", isLead: false },
      { userId: "mem-rob-05", fullName: "Manoj Prasad", clubRole: "Active Member", department: "Automobile Engg", batch: "2024-2028", usn: "1NT24AU019", initials: "MP", isLead: false },
    ],
  },
  {
    id: "club-ecell-05",
    name: "E-Cell Entrepreneurship Hub",
    category: "Business & Startups",
    description: "Campus startup incubator and investor pitching platform. Helps student founders transform ideas into scalable business ventures through venture pitch fests and founder roundtables.",
    leadUserId: "lead-ecell-05",
    leadName: "Samarth Mehta",
    meetingSchedule: "Mondays & Thursdays · 4:30 PM",
    roomOrVenue: "Incubation Center, Ground Floor",
    contactEmail: "ecell@campus.edu",
    memberCount: 76,
    bannerKey: "ecell-banner",
    status: ClubStatus.ACTIVE,
    createdBy: "system",
    membersData: [
      { userId: "mem-ecell-01", fullName: "Samarth Mehta", clubRole: "Head Coordinator & Founder", department: "Computer Science", batch: "2023-2027", usn: "1NT23CS090", initials: "SM", isLead: true },
      { userId: "mem-ecell-02", fullName: "Aayushi Singh", clubRole: "Incubation Lead", department: "Management Studies", batch: "2023-2027", usn: "1NT23MB004", initials: "AS", isLead: true },
      { userId: "mem-ecell-03", fullName: "Ritesh Mittal", clubRole: "Finance & Pitch Coordinator", department: "Information Science", batch: "2024-2028", usn: "1NT24IS049", initials: "RM", isLead: false },
      { userId: "mem-ecell-04", fullName: "Shreya Hegde", clubRole: "Corporate Outreach Lead", department: "Electronics & Comm", batch: "2023-2027", usn: "1NT23EC081", initials: "SH", isLead: false },
    ],
  },
  {
    id: "club-taarang-06",
    name: "Taarang Cultural & Performing Arts",
    category: "Cultural & Arts",
    description: "The vibrant heart of campus music, classical and contemporary dance, dramatics, stand-up comedy, and acoustic bands. Hosts annual inter-collegiate fest and evening jam sessions.",
    leadUserId: "lead-taarang-06",
    leadName: "Keerthana S",
    meetingSchedule: "Monday to Friday · 5:00 PM",
    roomOrVenue: "Main Auditorium & Open Amphitheater",
    contactEmail: "taarang.arts@campus.edu",
    memberCount: 110,
    bannerKey: "taarang-banner",
    status: ClubStatus.ACTIVE,
    createdBy: "system",
    membersData: [
      { userId: "mem-taa-01", fullName: "Keerthana S", clubRole: "Cultural Secretary", department: "Architecture", batch: "2023-2028", usn: "1NT23AR014", initials: "KS", isLead: true },
      { userId: "mem-taa-02", fullName: "Pranav Mohan", clubRole: "Music & Band Head", department: "Computer Science", batch: "2023-2027", usn: "1NT23CS061", initials: "PM", isLead: true },
      { userId: "mem-taa-03", fullName: "Lavanya Krishnan", clubRole: "Dance Coordinator", department: "AI & Machine Learning", batch: "2024-2028", usn: "1NT24AI029", initials: "LK", isLead: false },
      { userId: "mem-taa-04", fullName: "Gautam Iyer", clubRole: "Dramatics Lead", department: "Mechanical Engg", batch: "2023-2027", usn: "1NT23ME017", initials: "GI", isLead: false },
      { userId: "mem-taa-05", fullName: "Rithika S", clubRole: "Design & Stage Decor Head", department: "Civil Engineering", batch: "2024-2028", usn: "1NT24CV018", initials: "RS", isLead: false },
    ],
  },
];
