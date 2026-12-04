export type BookingService = { category?: "herren" | "damen" | "kinder" };
export type BookingBarber = { name: string };

export const isCansu = (name: string) => name.trim().toLocaleLowerCase("de") === "cansu";

export const hasWomenService = (services: BookingService[]) =>
  services.some(service => service.category === "damen");

export const hasMixedServiceGroups = (services: BookingService[]) =>
  hasWomenService(services) && services.some(service => service.category !== "damen");

export function eligibleBarbersForServices<T extends BookingBarber>(barbers: T[], services: BookingService[]): T[] {
  if (services.length === 0) return barbers;
  if (hasMixedServiceGroups(services)) return [];
  return hasWomenService(services)
    ? barbers.filter(barber => isCansu(barber.name))
    : barbers.filter(barber => !isCansu(barber.name));
}

export function barberCanServeServices(barberName: string, services: BookingService[]): boolean {
  if (services.length === 0 || hasMixedServiceGroups(services)) return false;
  return hasWomenService(services) ? isCansu(barberName) : !isCansu(barberName);
}
