import { LoginForm } from "@/components/LoginForm";

type LoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = (await searchParams) ?? {};
  const error = firstValue(params.error);
  const next = firstValue(params.next) ?? "/";

  return <LoginForm next={next} error={error} />;
}
