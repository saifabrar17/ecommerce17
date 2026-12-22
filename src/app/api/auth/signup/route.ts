import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  getClientIp,
  isTurnstileEnabled,
  verifyTurnstileToken,
} from "@/lib/turnstile";

const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().trim().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters").max(128),
    phone: z
      .string()
      .trim()
      .regex(/^01\d{9}$/, "Phone must be a valid 11-digit BD number (01XXXXXXXXX)")
      .optional()
      .or(z.literal("")),
    turnstileToken: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (isTurnstileEnabled() && !data.turnstileToken) {
      ctx.addIssue({
        code: "custom",
        path: ["turnstileToken"],
        message: "Please complete the verification check.",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid input",
        },
        { status: 400 }
      );
    }

    const verification = await verifyTurnstileToken(
      parsed.data.turnstileToken,
      getClientIp(request.headers)
    );
    if (!verification.success) {
      return NextResponse.json(
        { error: verification.error ?? "Verification failed. Please try again." },
        { status: 403 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        phone: parsed.data.phone ? parsed.data.phone : null,
        role: "CUSTOMER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Unable to create account right now." },
      { status: 500 }
    );
  }
}
