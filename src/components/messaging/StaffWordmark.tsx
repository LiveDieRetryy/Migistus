interface StaffWordmarkProps {
  className?: string;
}

export default function StaffWordmark({ className = '' }: StaffWordmarkProps) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src="/Icons/MIGISTUS%20crowned%20gold%20wordmark.png"
        alt="MIGISTUS staff"
        className="h-5 w-auto max-w-[120px] object-contain md:h-6 md:max-w-[150px]"
      />
    </span>
  );
}
