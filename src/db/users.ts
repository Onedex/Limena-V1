import { eq } from 'drizzle-orm';
import { normalizeEmail } from '../lib/authDomain.ts';
import { db } from './index.ts';
import { customerProfiles, users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  name: string,
) {
  try {
    const normalizedEmail = normalizeEmail(email);
    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existingByUid[0]) {
      const updated = await db
        .update(users)
        .set({
          email: normalizedEmail || existingByUid[0].email,
          name: name || existingByUid[0].name,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    if (normalizedEmail) {
      const existingByEmail = await db
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);
      if (existingByEmail[0]) {
        return existingByEmail[0];
      }
    }

    // Public OAuth sign-in may ONLY create a CUSTOMER account — never ADMIN/SUPERADMIN/WRITER.
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: name || 'Pelanggan LIMENA',
        role: 'CUSTOMER',
        accountType: 'CUSTOMER',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
        isActive: true,
      })
      .returning();

    await db
      .insert(customerProfiles)
      .values({
        userId: inserted.id,
        customerCode: `CUST-${String(inserted.id).padStart(4, '0')}`,
      })
      .onConflictDoNothing();

    return inserted;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Gagal memproses profil pengguna.', { cause: error });
  }
}
