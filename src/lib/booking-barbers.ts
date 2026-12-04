export type BookingService = { category?: "herren" | "damen" | "kinder" };
export type BookingBarber = { name: string };

export const isCansu = (name: string) => name.trim().toLocaleLowerCase("de") === "cansu";

export const hasWomenService = (services: BookingService[]) =>
  services.some(service => service.category === "damen");

export function eligibleBarbersForServices<T extends BookingBarber>(barbers: T[], services: BookingService[]): T[] {
  return hasWomenService(services) ? barbers.filter(barber => isCansu(barber.name)) : barbers;
}

export function barberCanServeServices(barberName: string, services: BookingService[]): boolean {
  return !hasWomenService(services) || isCansu(barberName);
}
