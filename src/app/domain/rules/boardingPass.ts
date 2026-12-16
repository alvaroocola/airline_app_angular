export interface BoardingPassData {
  passengerName: string;
  /** Ciudad y código de salida, por ejemplo «Lima (LIM)». */
  departure: string;
  arrival: string;
  flightNumber: string;
  /** Fecha ya formateada (formatDayLong o similar). */
  departureDate: string;
  /** Asiento real del pasajero en este vuelo; sin asiento no se puede emitir el pase. */
  seat: string | null | undefined;
  departureTime: string;
  arrivalTime: string;
  gate: string;
  bookingCode?: string;
}

const REQUIRED: (keyof BoardingPassData)[] = ['passengerName', 'departure', 'arrival', 'flightNumber', 'departureDate', 'seat', 'departureTime', 'arrivalTime', 'gate'];

/** Devuelve el nombre del primer dato que falta (para no dibujar la palabra «undefined» en el pase), o null. */
export function missingBoardingPassField(data: BoardingPassData): keyof BoardingPassData | null {
  return REQUIRED.find((key) => !data[key] || String(data[key]).trim() === '') ?? null;
}

export function boardingPassFileName(data: Pick<BoardingPassData, 'flightNumber' | 'seat'>): string {
  const clean = (text: string) => text.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `pase-de-abordar-${clean(data.flightNumber)}-${clean(String(data.seat))}.png`;
}

const TEMPLATE = '/images/ticket_template.png';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo cargar la plantilla del pase de abordar'));
    image.src = src;
  });
}

/** Dibuja los datos sobre la plantilla y descarga la imagen. Lanza si falta un dato o la plantilla no carga. */
export async function downloadBoardingPass(data: BoardingPassData): Promise<void> {
  const missing = missingBoardingPassField(data);
  if (missing) throw new Error(`Falta el dato «${missing}» para emitir el pase de abordar`);

  const image = await loadImage(TEMPLATE);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar el pase de abordar');

  ctx.drawImage(image, 0, 0);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = 'black';
  ctx.fillText(data.passengerName, 60, 210);
  ctx.fillText(data.departure, 230, 300);
  ctx.fillText(data.arrival, 230, 360);
  ctx.fillText(data.flightNumber, 60, 655);
  ctx.fillText(data.departureDate, 230, 720);
  ctx.fillText(String(data.seat), 230, 790);
  ctx.fillText(data.departureTime, 415, 655);
  ctx.fillText(data.arrivalTime, 415, 755);
  ctx.fillText(data.gate, 415, 850);

  const link = document.createElement('a');
  link.download = boardingPassFileName({ flightNumber: data.flightNumber, seat: data.seat });
  link.href = canvas.toDataURL('image/png');
  link.click();
}
