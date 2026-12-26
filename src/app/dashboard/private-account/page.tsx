import { redirect } from 'next/navigation';
import OverviewView from '@/components/dashboard/views/overview-view';
import { getServerSession } from '@/lib/auth';

export const metadata = {
  title: 'Private Owner Account',
};

export const dynamic = 'force-dynamic';

export default async function PrivateOwnerAccountPage() {
  const context = await getServerSession();

  if (!context) {
    redirect('/sign-in');
  }

  if (context.user.role !== 'OWNER') {
    redirect('/dashboard');
  }

  return <OverviewView />;
}
