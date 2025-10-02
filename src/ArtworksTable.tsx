import { useEffect, useState, useRef } from "react";
import { DataTable } from "primereact/datatable";
import type { DataTableSelectionMultipleChangeEvent, DataTableStateEvent } from "primereact/datatable";
import { Column } from "primereact/column";
import { OverlayPanel } from "primereact/overlaypanel";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import type { InputNumberValueChangeEvent } from "primereact/inputnumber";
import { FaChevronDown } from "react-icons/fa";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";

interface ApiResponse {
  pagination: {
    total: number;
    limit: number;
    offset: number;
    total_pages: number;
    current_page: number;
  };
  data: Artwork[];
}

interface Artwork {
  id: number;
  title: string;
  place_of_origin: string;
  artist_display: string;
  inscriptions: string | null;
  date_start: number;
  date_end: number;
}

export default function ArtworksTable() {
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [lazyState, setLazyState] = useState({ first: 0, rows: 10, page: 1 });

  // Selection states
  const [selectedArtworks, setSelectedArtworks] = useState<Artwork[]>([]);
  const [allSelectedIds, setAllSelectedIds] = useState<Set<number>>(new Set());
  const [autoSelectedIds, setAutoSelectedIds] = useState<Set<number>>(new Set());

  const [inputNumber, setInputNumber] = useState<number>(1);
  const op = useRef<OverlayPanel>(null);

  // Fetch a page from API
  const fetchPage = async (page: number, rows: number) => {
    const res = await fetch(
      `https://api.artic.edu/api/v1/artworks?page=${page}&limit=${rows}`
    );
    const data: ApiResponse = await res.json();
    return data;
  };

  // Load current page
  useEffect(() => {
    const loadCurrentPage = async () => {
      setLoading(true);
      try {
        const data = await fetchPage(lazyState.page, lazyState.rows);
        setArtworks(data.data);
        setTotalRecords(data.pagination.total);
        // Update selected rows for current page
        setSelectedArtworks(data.data.filter((a) => allSelectedIds.has(a.id)));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadCurrentPage();
  }, [lazyState.page, lazyState.rows, allSelectedIds]);

  // Pagination handler
  const onPage = (event: DataTableStateEvent) => {
    setLazyState({
      first: event.first ?? 0,
      rows: event.rows ?? 10,
      page: (event.page ?? 0) + 1,
    });
  };

  // Auto-select first N rows across pages
  const selectRows = async () => {
    const newSelectedIds = new Set(allSelectedIds);
    const newAutoIds = new Set(autoSelectedIds);
    let remaining = inputNumber;
    let page = 1;
    const pageSize = lazyState.rows;
    const totalPages = Math.ceil(totalRecords / pageSize);

    while (remaining > 0 && page <= totalPages) {
      const data = await fetchPage(page, pageSize);
      for (let row of data.data) {
        if (remaining === 0) break;
        newSelectedIds.add(row.id);
        newAutoIds.add(row.id);
        remaining--;
      }
      page++;
    }

    setAllSelectedIds(newSelectedIds);
    setAutoSelectedIds(newAutoIds);

    // Update current page selection
    setSelectedArtworks(artworks.filter((a) => newSelectedIds.has(a.id)));
    op.current?.hide();
  };

  // Checkbox column body
  const checkboxBodyTemplate = (rowData: Artwork) => {
    const isChecked = allSelectedIds.has(rowData.id);

    return (
      <div className="flex items-center gap-1">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={(e) => {
            const updatedIds = new Set(allSelectedIds);
            const updatedAutoIds = new Set(autoSelectedIds);
            if (e.target.checked) updatedIds.add(rowData.id);
            else {
              updatedIds.delete(rowData.id);
              updatedAutoIds.delete(rowData.id);
            }
            setAllSelectedIds(updatedIds);
            setAutoSelectedIds(updatedAutoIds);
            setSelectedArtworks(artworks.filter((a) => updatedIds.has(a.id)));
          }}
        />
      </div>
    );
  };

  // Header checkbox for "Select All on Page"
  const headerCheckbox = (
    <input
      type="checkbox"
      checked={artworks.length > 0 && artworks.every((a) => allSelectedIds.has(a.id))}
      onChange={(e) => {
        const updatedIds = new Set(allSelectedIds);
        if (e.target.checked) {
          artworks.forEach((a) => updatedIds.add(a.id));
        } else {
          artworks.forEach((a) => updatedIds.delete(a.id));
        }
        setAllSelectedIds(updatedIds);
        setSelectedArtworks(artworks.filter((a) => updatedIds.has(a.id)));
      }}
    />
  );

  // Title column header with chevron on the left
  const titleHeader = (
    <div className="flex items-center gap-2">
      <Button
        icon={<FaChevronDown />}
        onClick={(e) => op.current?.toggle(e)}
        className="p-button-rounded p-button-text p-button-sm"
      />
      <span>Title</span>
    </div>
  );

  return (
    <div className="card p-4">
      <h2 className="text-xl font-bold mb-4">Artworks</h2>

      <OverlayPanel ref={op} dismissable>
        <div className="flex flex-col gap-2 p-2">
          <label>Enter number of rows to auto-select:</label>
          <InputNumber
            value={inputNumber}
            onValueChange={(e: InputNumberValueChangeEvent) => setInputNumber(e.value ?? 1)}
            min={1}
            max={totalRecords}
          />
          <Button label="Submit" onClick={selectRows} className="mt-2" />
        </div>
      </OverlayPanel>

      <DataTable
        value={artworks}
        lazy
        paginator
        rows={lazyState.rows}
        first={lazyState.first}
        totalRecords={totalRecords}
        onPage={onPage}
        loading={loading}
        stripedRows
        showGridlines
        responsiveLayout="scroll"
        selection={selectedArtworks}
        selectionMode="multiple"
        onSelectionChange={(e: DataTableSelectionMultipleChangeEvent<Artwork[]>) => {
          setSelectedArtworks(e.value);
          const updatedIds = new Set(allSelectedIds);
          const updatedAutoIds = new Set(autoSelectedIds);
          e.value.forEach((a: Artwork) => updatedIds.add(a.id));
          artworks.forEach((a) => {
            if (!e.value.includes(a)) {
              updatedIds.delete(a.id);
              updatedAutoIds.delete(a.id);
            }
          });
          setAllSelectedIds(updatedIds);
          setAutoSelectedIds(updatedAutoIds);
        }}
        dataKey="id"
      >
        <Column
          header={headerCheckbox}
          body={checkboxBodyTemplate}
          headerStyle={{ width: "4rem" }}
        />
        <Column field="title" header={titleHeader} sortable />
        <Column field="place_of_origin" header="Origin" sortable />
        <Column field="artist_display" header="Artist" sortable />
        <Column field="inscriptions" header="Inscriptions" />
        <Column field="date_start" header="Date Start" sortable />
        <Column field="date_end" header="Date End" sortable />
      </DataTable>
    </div>
  );
}