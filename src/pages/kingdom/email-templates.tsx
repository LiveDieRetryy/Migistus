import React from 'react';
import { GetServerSideProps } from 'next';
import { getSessionFromRequest } from '@/lib/session';
import AdminTopNav from '@/components/layout/AdminTopNav';
import EmailTemplateEditor from '@/components/admin/EmailTemplateEditor';

export default function EmailTemplatesPage() {
  return (
    <div className="min-h-screen bg-zinc-950">
      <AdminTopNav />
      <EmailTemplateEditor />
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const session = await getSessionFromRequest(context.req);

  if (!session || session.tier !== 'Admin') {
    return {
      redirect: {
        destination: '/admin-login',
        permanent: false,
      },
    };
  }

  return {
    props: {},
  };
};
