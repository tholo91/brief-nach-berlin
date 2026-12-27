---
type: quick
phase: 999.8
status: complete
---

# Empfänger richtiggestellt

- 2.179 PLZ mit mehreren möglichen Wahlkreisen starten ohne Vorauswahl. PLZ mit einem Wahlkreis bleiben unverändert.
- 18 PLZ zeigen statt eines gleichnamigen Rathauses in einem anderen Kreis den Suchhinweis.
- Der Import prüft den Kreis künftig selbst. Die Datendatei wurde gezielt korrigiert, weil die Destatis-XLSX nicht im Repo liegt.
- Offen: genaue Zuordnung in Großstädten über Flächen (999.8).
- Review-Nachtrag: Die Wahlkreiszahl der PLZ kommt jetzt vom Server, damit auch bei MdBs aus nur einem Wahlkreis niemand vorausgewählt ist.
- Schulmodus: Begründung behauptet bei mehreren Wahlkreisen nicht mehr „deinen Wahlkreis“.
- Offen: Schulmodus wählt dort serverseitig weiter ein Direktmandat (Entscheidung Thomas).
