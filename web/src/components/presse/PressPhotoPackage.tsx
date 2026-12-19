"use client";

import Image from "next/image";
import { useId, useRef, type ReactNode } from "react";

const IMAGE_PATH = "/presse/bilder";
const IMAGES = [
  {
    name: "Gründerporträt",
    file: "thomas-lorenz-gruenderportraet.jpg",
    alt: "Thomas Lorenz, Gründer von Brief-nach-Berlin.",
    width: 1497,
    height: 1786,
  },
  {
    name: "Kuppel-Logo",
    file: "brief-nach-berlin-logo.jpg",
    alt: "Ein Luftpostumschlag über der Reichstagskuppel mit dem Schriftzug Brief-nach-Berlin.",
    width: 1500,
    height: 900,
  },
  {
    name: "Luftpostkarte",
    file: "brief-nach-berlin-luftpostkarte.jpg",
    alt: "Eine Luftpostkarte mit Berliner Skyline und dem Schriftzug Brief-nach-Berlin.",
    width: 1914,
    height: 1346,
  },
];
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen";

export function PressPhotoPackage({ icon, className }: { icon: ReactNode; className: string }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        className={className}
        onClick={() => dialogRef.current?.showModal()}
      >
        {icon}
        Fotopaket
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => triggerRef.current?.focus()}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-sm border border-waldgruen/20 bg-creme p-5 font-body text-waldgruen-dark shadow-xl backdrop:bg-waldgruen-dark/45 sm:p-7"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-typewriter text-xl font-bold sm:text-2xl">Fotopaket</h2>
          <form method="dialog">
            <button type="submit" className={`min-h-11 rounded-sm px-2 text-sm underline underline-offset-4 ${FOCUS}`}>
              Schließen
            </button>
          </form>
        </div>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          {IMAGES.map(({ name, file, alt, width, height }) => (
            <li key={file} className="min-w-0 first:col-span-2 first:grid first:grid-cols-2 first:items-center first:gap-x-3 sm:first:col-span-1 sm:first:block">
              <Image
                src={`${IMAGE_PATH}/${file}`}
                alt={alt}
                width={width}
                height={height}
                sizes="(max-width: 39.99rem) 42vw, 12rem"
                className={`mb-2 aspect-[3/2] w-full rounded-sm border border-waldgruen/15 ${width < height ? "object-cover object-[center_30%]" : "object-contain"}`}
              />
              <div>
                <h3 className="font-bold">{name}</h3>
                <p className="text-sm text-warmgrau">JPG · {width} × {height} px</p>
                <a
                  href={`${IMAGE_PATH}/${file}`}
                  download
                  className={`inline-flex min-h-11 items-center rounded-sm text-sm underline underline-offset-4 ${FOCUS}`}
                >
                  JPG herunterladen<span className="sr-only"> ({name})</span>
                </a>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-2 border-t border-waldgruen/15 pt-4">
          <p className="mb-3 text-sm text-warmgrau">
            Foto · Thomas Lorenz<br />
            KI-Illustrationen · Brief-nach-Berlin
          </p>
          <a
            href={`${IMAGE_PATH}/brief-nach-berlin-fotopaket.zip`}
            download
            className={`inline-flex min-h-11 w-full items-center justify-center rounded-sm bg-waldgruen-dark px-4 font-bold text-creme hover:bg-waldgruen sm:w-auto ${FOCUS}`}
          >
            Alles als ZIP herunterladen
          </a>
        </div>
      </dialog>
    </>
  );
}
