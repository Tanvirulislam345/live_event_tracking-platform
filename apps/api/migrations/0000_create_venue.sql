CREATE TYPE "public"."user_role" AS ENUM('customer', 'organizer');--> statement-breakpoint
CREATE TYPE "public"."promotion_scope" AS ENUM('SEAT', 'BOOKING');--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" "user_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"organizer_id" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"time_zone" text NOT NULL,
	"max_seats_per_booking" integer NOT NULL,
	"hold_minutes" integer NOT NULL,
	"service_fee_bps" integer NOT NULL,
	"service_fee_min_poisha" integer NOT NULL,
	"service_fee_max_poisha" integer NOT NULL,
	"vat_bps" integer NOT NULL,
	CONSTRAINT "events_slug_unique" UNIQUE("slug"),
	CONSTRAINT "events_max_seats_positive" CHECK ("events"."max_seats_per_booking" > 0),
	CONSTRAINT "events_hold_minutes_positive" CHECK ("events"."hold_minutes" > 0),
	CONSTRAINT "events_service_fee_bps_range" CHECK ("events"."service_fee_bps" between 0 and 10000),
	CONSTRAINT "events_service_fee_limits" CHECK (0 <= "events"."service_fee_min_poisha" and "events"."service_fee_min_poisha" <= "events"."service_fee_max_poisha"),
	CONSTRAINT "events_vat_bps_range" CHECK ("events"."vat_bps" between 0 and 10000)
);
--> statement-breakpoint
CREATE TABLE "refund_tiers" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "refund_tiers_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event_id" integer NOT NULL,
	"min_hours_before" integer NOT NULL,
	"refund_bps" integer NOT NULL,
	CONSTRAINT "refund_tiers_event_hours_unique" UNIQUE("event_id","min_hours_before"),
	CONSTRAINT "refund_tiers_hours_not_negative" CHECK ("refund_tiers"."min_hours_before" >= 0),
	CONSTRAINT "refund_tiers_bps_range" CHECK ("refund_tiers"."refund_bps" between 0 and 10000)
);
--> statement-breakpoint
CREATE TABLE "seat_rows" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "seat_rows_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event_id" integer NOT NULL,
	"section_id" integer NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "seat_rows_event_label_unique" UNIQUE("event_id","label")
);
--> statement-breakpoint
CREATE TABLE "seats" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "seats_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"row_id" integer NOT NULL,
	"number" integer NOT NULL,
	CONSTRAINT "seats_row_number_unique" UNIQUE("row_id","number"),
	CONSTRAINT "seats_number_positive" CHECK ("seats"."number" > 0)
);
--> statement-breakpoint
CREATE TABLE "sections" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sections_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event_id" integer NOT NULL,
	"name" text NOT NULL,
	"price_poisha" integer NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "sections_event_name_unique" UNIQUE("event_id","name"),
	CONSTRAINT "sections_id_event_unique" UNIQUE("id","event_id"),
	CONSTRAINT "sections_price_not_negative" CHECK ("sections"."price_poisha" >= 0)
);
--> statement-breakpoint
CREATE TABLE "promotion_sections" (
	"promotion_id" integer NOT NULL,
	"section_id" integer NOT NULL,
	CONSTRAINT "promotion_sections_promotion_id_section_id_pk" PRIMARY KEY("promotion_id","section_id")
);
--> statement-breakpoint
CREATE TABLE "promotions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "promotions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event_id" integer NOT NULL,
	"name" text NOT NULL,
	"scope" "promotion_scope" NOT NULL,
	"discount_bps" integer NOT NULL,
	"priority" integer NOT NULL,
	"ends_at" timestamp with time zone,
	"coupon_code" text,
	"min_seats" integer,
	"min_subtotal_poisha" integer,
	"max_discount_poisha" integer,
	CONSTRAINT "promotions_event_priority_unique" UNIQUE("event_id","priority"),
	CONSTRAINT "promotions_event_coupon_unique" UNIQUE("event_id","coupon_code"),
	CONSTRAINT "promotions_discount_bps_range" CHECK ("promotions"."discount_bps" between 1 and 10000),
	CONSTRAINT "promotions_seat_scope_conditions" CHECK ("promotions"."scope" = 'BOOKING' or num_nonnulls("promotions"."coupon_code", "promotions"."min_seats", "promotions"."min_subtotal_poisha", "promotions"."max_discount_poisha") = 0)
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_users_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_tiers" ADD CONSTRAINT "refund_tiers_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seat_rows" ADD CONSTRAINT "seat_rows_section_event_fk" FOREIGN KEY ("section_id","event_id") REFERENCES "public"."sections"("id","event_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seats" ADD CONSTRAINT "seats_row_id_seat_rows_id_fk" FOREIGN KEY ("row_id") REFERENCES "public"."seat_rows"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_sections" ADD CONSTRAINT "promotion_sections_promotion_id_promotions_id_fk" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_sections" ADD CONSTRAINT "promotion_sections_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_organizer_id_index" ON "events" USING btree ("organizer_id");--> statement-breakpoint
CREATE INDEX "seat_rows_section_id_index" ON "seat_rows" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "promotion_sections_section_id_index" ON "promotion_sections" USING btree ("section_id");