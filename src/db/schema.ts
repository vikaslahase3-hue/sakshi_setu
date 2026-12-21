import { pgTable, serial, text, boolean, integer, jsonb } from "drizzle-orm/pg-core";
import type { Witness, UpdateEntry } from "@/lib/format";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(), // 'court' | 'police'
  designation: text("designation").notNull(),
  station: text("station").notNull().default("खामगाव"),
  pin: text("pin").notNull().default("1234"),
  active: boolean("active").notNull().default(true),
});

export const requests = pgTable("requests", {
  id: serial("id").primaryKey(),
  refNo: text("ref_no").notNull().unique(),
  courtOfficerId: integer("court_officer_id").notNull(),
  courtName: text("court_name").notNull(),
  caseType: text("case_type").notNull(),
  crNo: text("cr_no").notNull().default(""),
  ccNo: text("cc_no").notNull().default(""),
  sections: text("sections").notNull().default(""),
  complainant: text("complainant").notNull().default(""),
  accused: text("accused").notNull().default(""),
  hearingDate: text("hearing_date").notNull(),
  hearingTime: text("hearing_time").notNull().default(""),
  query: text("query").notNull().default(""),
  witnesses: jsonb("witnesses").$type<Witness[]>().notNull().default([]),
  status: text("status").notNull().default("pending"),
  escortOfficer: text("escort_officer").notNull().default(""),
  vehicleNo: text("vehicle_no").notNull().default(""),
  departureTime: text("departure_time").notNull().default(""),
  policeRemarks: text("police_remarks").notNull().default(""),
  updates: jsonb("updates").$type<UpdateEntry[]>().notNull().default([]),
  createdAt: text("created_at").notNull(),
});

export type UserRow = typeof users.$inferSelect;
export type RequestRow = typeof requests.$inferSelect;
