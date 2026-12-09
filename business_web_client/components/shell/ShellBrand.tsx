import Image from "next/image";

export function ShellBrand({ businessName }: { businessName: string }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      <Image src="/logo/fortis_logo_darkbg.svg" alt="Fortis" width={1290} height={400} className="h-6 w-auto self-start" />
      <p className="truncate rounded-sm border border-dark-outline-variant px-2 py-1 font-mono text-mono-sm text-fortis-sage" title={businessName}>
        {businessName}
      </p>
    </div>
  );
}
