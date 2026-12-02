import { useEffect, useMemo, useRef, useState, useImperativeHandle } from "react";
import L from "leaflet";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import type { Layer, PathOptions } from "leaflet";
import type { FeatureCollection } from "geojson";
import type { InteractiveHealthMapProps } from "@/components/InteractiveHealthMap";
import {
  mapColorWithOpacity,
  mapOpacityForCount,
  summarizeHealthIssuesByArea,
  topHealthIssuesLabel,
} from "@/components/maps/health-issue-map-utils";
import { loadDistrictBoundaries, loadProvinceBoundaries } from "@/services/map-boundary-service";
import type { DistrictBoundaryCollection, DistrictBoundaryProperties, ProvinceBoundaryCollection, ProvinceBoundaryProperties } from "@/types/map";

const thailandCenter: [number, number] = [13.736, 100.523];
const fallbackIssueColor = "#1d9bf0";

const agencyPalette = [
  "#FF3B30", "#FF9500", "#FFCC00", "#4CD964", "#5AC8FA",
  "#007AFF", "#5856D6", "#FF2D55", "#009688", "#795548",
  "#12d67bff", "#E91E63", "#8BC34A",
];

type ProvinceFeatureLike = { properties: ProvinceBoundaryProperties };
type DistrictFeatureLike = { properties: DistrictBoundaryProperties };

function buildAgencyColorMap(agencyCodes: string[]) {
  return new Map(agencyCodes.map((code, index) => [code, agencyPalette[index % agencyPalette.length]]));
}

function MapBoundsController({
  boundaries,
  maxZoom,
  padding,
  viewportKey,
}: {
  boundaries: DistrictBoundaryCollection | ProvinceBoundaryCollection | null;
  maxZoom: number;
  padding: number;
  viewportKey: string;
}) {
  const map = useMap();
  const lastViewportKeyRef = useRef("");

  useEffect(() => {
    if (!boundaries || boundaries.features.length === 0) return;
    if (lastViewportKeyRef.current === viewportKey) return;

    const layer = L.geoJSON({ type: "FeatureCollection", features: boundaries.features } as FeatureCollection);
    const bounds = layer.getBounds();
    if (!bounds.isValid()) return;

    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false, pan: false });
      map.fitBounds(bounds, {
        animate: false,
        padding: [padding, padding],
        maxZoom,
      });
      lastViewportKeyRef.current = viewportKey;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [boundaries, map, maxZoom, padding, viewportKey]);
  return null;
}

function MapController({ setMapInstance }: { setMapInstance: (map: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    setMapInstance(map);
  }, [map, setMapInstance]);
  return null;
}

export default function InteractiveHealthMapClient({
  coverage,
  provinceCoverage,
  agencyProvinceMap,
  selectedAgencyCode,
  selectedProvinceFromChart,
  selectedDistrictFromMap,
  selectedSubdistrictFromMap,
  issueRecords = [],
  issueColorMap = {},
  selectedIssue = "",
  selectedIssueColor = fallbackIssueColor,
  onSelectAgency,
  onSelectProvince,
  onSelectDistrict,
  onSelectSubdistrict,
  forwardedRef,
}: InteractiveHealthMapProps) {
  const [boundaries, setBoundaries] = useState<ProvinceBoundaryCollection | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selectedProvinceCode, setSelectedProvinceCode] = useState("");
  const [districtBoundaries, setDistrictBoundaries] = useState<DistrictBoundaryCollection | null>(null);
  const [districtStatus, setDistrictStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [selectedDistrictCode, setSelectedDistrictCode] = useState("");
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);

  useImperativeHandle(forwardedRef, () => ({
    resetView: () => {
      if (mapInstance) {
        mapInstance.setView(thailandCenter, 5.4);
      }
    }
  }));

  const agencyCodes = useMemo(() => [...new Set(agencyProvinceMap.map((item) => item.agency_code))].sort(), [agencyProvinceMap]);
  const visibleProvinceCodeSet = useMemo(() => new Set(provinceCoverage.map((item) => item.province_code)), [provinceCoverage]);
  const agencyColorMap = useMemo(() => buildAgencyColorMap(agencyCodes), [agencyCodes]);
  const provinceToAgency = useMemo(() => new Map(agencyProvinceMap.map((item) => [item.province_code, item.agency_code])), [agencyProvinceMap]);
  const agencyLabelMap = useMemo(() => new Map(coverage.map((item) => [item.agency_code, item.agency_name])), [coverage]);
  const provinceCoverageMap = useMemo(() => new Map(provinceCoverage.map((item) => [item.province_code, item.record_count])), [provinceCoverage]);
  const provinceNameMap = useMemo(() => new Map((boundaries?.features ?? []).map((item) => [item.properties.province_code, item.properties.province_name])), [boundaries]);
  const visibleIssueRecords = useMemo(() => {
    const issue = selectedIssue.trim();
    return issue ? issueRecords.filter((record) => record.issue === issue) : issueRecords;
  }, [issueRecords, selectedIssue]);
  const districtIssueSummaries = useMemo(
    () => summarizeHealthIssuesByArea(visibleIssueRecords, (record) => record.districtCode),
    [visibleIssueRecords]
  );
  const maxDistrictIssueCount = useMemo(
    () => Math.max(0, ...[...districtIssueSummaries.values()].map((summary) => summary.count)),
    [districtIssueSummaries]
  );
  
  const visibleBoundaries = useMemo<ProvinceBoundaryCollection | null>(() => {
    if (!boundaries) return null;
    const allowedFeatures = boundaries.features.filter((feature) => visibleProvinceCodeSet.has(feature.properties.province_code));
    if (!selectedAgencyCode) return { ...boundaries, features: allowedFeatures };
    return { ...boundaries, features: allowedFeatures.filter((feature) => provinceToAgency.get(feature.properties.province_code) === selectedAgencyCode) };
  }, [boundaries, provinceToAgency, selectedAgencyCode, visibleProvinceCodeSet]);
  const provinceViewportKey = useMemo(
    () => `province:${selectedAgencyCode || "all"}:${(visibleBoundaries?.features ?? []).map((feature) => feature.properties.province_code).sort().join(",")}`,
    [selectedAgencyCode, visibleBoundaries]
  );
  const districtViewportKey = useMemo(
    () => `district:${selectedProvinceCode}:${(districtBoundaries?.features ?? []).map((feature) => feature.properties.district_code).sort().join(",")}`,
    [districtBoundaries, selectedProvinceCode]
  );

  const selectedAgencyName = selectedAgencyCode ? agencyLabelMap.get(selectedAgencyCode) ?? selectedAgencyCode : "";
  const selectedAgencyColor = selectedAgencyCode ? agencyColorMap.get(selectedAgencyCode) ?? fallbackIssueColor : fallbackIssueColor;
  const selectedProvinceName = selectedProvinceCode ? provinceNameMap.get(selectedProvinceCode) ?? selectedProvinceCode : "";
  const isMapBusy = status === "loading" || districtStatus === "loading";
  const resolveIssueColor = (dominantIssue?: string) => {
    if (selectedIssue) return selectedIssueColor;
    if (!dominantIssue) return fallbackIssueColor;
    return issueColorMap[dominantIssue] ?? fallbackIssueColor;
  };


  // Sync from external chart province selection
  useEffect(() => {
    if (!selectedProvinceFromChart) {
      setSelectedProvinceCode("");
      setSelectedDistrictCode("");
      return;
    }
    if (selectedProvinceFromChart === selectedProvinceCode) return;
    setSelectedProvinceCode(selectedProvinceFromChart);
    setSelectedDistrictCode("");
  }, [selectedProvinceFromChart, selectedProvinceCode]);

  // Sync from external district selection
  useEffect(() => {
    if (!selectedDistrictFromMap) {
      setSelectedDistrictCode("");
      return;
    }
    if (selectedDistrictFromMap === selectedDistrictCode) return;
    setSelectedDistrictCode(selectedDistrictFromMap);
  }, [selectedDistrictFromMap, selectedDistrictCode]);

  useEffect(() => {
    setSelectedProvinceCode("");
    setSelectedDistrictCode("");
    setDistrictBoundaries(null);
    setDistrictStatus("idle");
  }, [selectedAgencyCode]);

  useEffect(() => {
    setSelectedDistrictCode("");
    setDistrictBoundaries(null);
    if (!selectedProvinceCode) { setDistrictStatus("idle"); return; }
    let mounted = true;
    const load = async () => {
      setDistrictStatus("loading");
      try {
        const data = await loadDistrictBoundaries(selectedProvinceCode);
        if (!mounted) return;
        setDistrictBoundaries({ ...data, features: data.features.filter((feature) => visibleProvinceCodeSet.has(feature.properties.province_code)) });
        setDistrictStatus("ready");
      } catch { if (!mounted) return; setDistrictStatus("error"); }
    };
    void load();
    return () => { mounted = false; };
  }, [selectedProvinceCode, visibleProvinceCodeSet]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setStatus("loading");
      try {
        const data = await loadProvinceBoundaries();
        if (!mounted) return;
        setBoundaries(data);
        setStatus("ready");
      } catch { if (!mounted) return; setStatus("error"); }
    };
    void load();
    return () => { mounted = false; };
  }, []);

  const featureStyle = (feature?: ProvinceFeatureLike): PathOptions => {
    const provinceCode = feature?.properties.province_code ?? "";
    const agencyCode = provinceToAgency.get(provinceCode);
    const isSelected = Boolean(selectedAgencyCode && agencyCode === selectedAgencyCode);
    const isSelectedProvince = Boolean(selectedProvinceCode && provinceCode === selectedProvinceCode);
    if (!agencyCode) return { color: "#cbd5e1", fillColor: "#e2e8f0", fillOpacity: 0.45, weight: 1 };
    if (selectedAgencyCode) {
      return {
        color: isSelectedProvince ? "#020617" : "#ffffff",
        fillColor: agencyColorMap.get(agencyCode) ?? fallbackIssueColor,
        fillOpacity: isSelectedProvince ? 0.94 : 0.78,
        weight: isSelectedProvince ? 3 : 1.35,
      };
    }
    return {
      color: isSelectedProvince ? "#020617" : isSelected ? "#ffffff" : "#f8fafc",
      fillColor: isSelected ? (isSelectedProvince ? "#f97316" : "#ff039a") : agencyColorMap.get(agencyCode) ?? "#03a7f3",
      fillOpacity: isSelectedProvince ? 0.92 : isSelected ? 0.8 : 0.68,
      weight: isSelectedProvince ? 3 : isSelected ? 2.1 : 1.2,
    };
  };

  const onEachFeature = (feature: ProvinceFeatureLike, layer: Layer) => {
    const provinceCode = feature.properties.province_code;
    const agencyCode = provinceToAgency.get(provinceCode);
    const agencyName = agencyCode ? agencyLabelMap.get(agencyCode) ?? agencyCode : "ยังไม่ผูก สคร.";
    const recordCount = provinceCoverageMap.get(provinceCode) ?? 0;
    const clickHint = selectedAgencyCode ? "คลิกเพื่อดูประเด็นรายอำเภอ" : "คลิกเพื่อเลือก สคร.";
    layer.bindTooltip(`<strong>${feature.properties.province_name}</strong><br/>${agencyName}<br/>${recordCount.toLocaleString("th-TH")} รายการ<br/>${clickHint}`, { sticky: true });
    layer.on("click", () => {
      if (!agencyCode || !visibleProvinceCodeSet.has(provinceCode)) return;
      if (selectedAgencyCode) {
        if (onSelectProvince) onSelectProvince(provinceCode);
        else setSelectedProvinceCode(provinceCode);
      }
      else onSelectAgency?.(agencyCode);
    });
  };

  const districtFeatureStyle = (feature?: DistrictFeatureLike): PathOptions => {
    const districtCode = feature?.properties.district_code ?? "";
    const selected = Boolean(selectedDistrictCode && districtCode === selectedDistrictCode);
    const summary = districtIssueSummaries.get(districtCode);
    const count = summary?.count ?? 0;
    const fillColor = count > 0
      ? mapColorWithOpacity(resolveIssueColor(summary?.dominantIssue), mapOpacityForCount(count, maxDistrictIssueCount))
      : "#e2e8f0";
    return {
      color: selected ? "#020617" : count > 0 ? "#ffffff" : "#cbd5e1",
      fillColor,
      fillOpacity: count > 0 ? 0.98 : 0.34,
      weight: selected ? 3 : count > 0 ? 1.4 : 0.8,
    };
  };

  const onEachDistrictFeature = (feature: DistrictFeatureLike, layer: Layer) => {
    const districtCode = feature.properties.district_code;
    const issueSummary = districtIssueSummaries.get(districtCode);
    const issueCount = issueSummary?.count ?? 0;
    layer.bindTooltip(`<strong>${feature.properties.district_name}</strong><br/>${selectedProvinceName}<br/>${selectedIssue || "ประเด็นหลักของพื้นที่"}<br/>${issueCount.toLocaleString("th-TH")} ประเด็น<br/>${topHealthIssuesLabel(issueSummary)}<br/>คลิกเพื่อเลือกอำเภอ`, { sticky: true });
    layer.on("click", () => {
      if (onSelectDistrict) onSelectDistrict(districtCode);
      else setSelectedDistrictCode(districtCode);
    });
  };

  if (status === "error") return <div className="interactive-map__loading interactive-map__loading--error"><p>โหลดไฟล์ขอบเขตจังหวัดไม่สำเร็จ</p><span>ตรวจสอบ `web/public/map-boundaries/provinces.geojson`</span></div>;

  return (
    <div className="interactive-map">
      <div className="interactive-map__canvas-wrap">
        <MapContainer
          className="interactive-map__canvas"
          center={thailandCenter}
          zoom={5.4}
          scrollWheelZoom={false}
          zoomAnimation={false}
          fadeAnimation={false}
          markerZoomAnimation={false}
          attributionControl
        >
          <MapController setMapInstance={setMapInstance} />
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {districtBoundaries ? (
            <>
              <MapBoundsController boundaries={districtBoundaries} maxZoom={9} padding={18} viewportKey={districtViewportKey} />
              <GeoJSON key={`district-${selectedProvinceCode}-${selectedIssue || "all"}-${districtBoundaries.features.length}`} data={districtBoundaries} style={districtFeatureStyle} onEachFeature={onEachDistrictFeature} />
            </>
          ) : visibleBoundaries ? (
            <>
              {!selectedProvinceCode ? (
                <MapBoundsController
                  boundaries={visibleBoundaries}
                  maxZoom={selectedAgencyCode ? 7 : 6}
                  padding={selectedAgencyCode ? 10 : 24}
                  viewportKey={provinceViewportKey}
                />
              ) : null}
              <GeoJSON key={`${selectedAgencyCode ?? "all"}-${selectedIssue || "all"}-${visibleBoundaries.features.length}`} data={visibleBoundaries} style={featureStyle} onEachFeature={onEachFeature} />
            </>
          ) : null}
        </MapContainer>
        {isMapBusy ? <div className="interactive-map__overlay" role="status"><span></span><p>{districtStatus === "loading" ? `กำลังโหลดอำเภอของจังหวัด${selectedProvinceName}` : "กำลังโหลดแผนที่"}</p></div> : null}
      </div>

      <div className="interactive-map__legend">
        {!selectedAgencyCode ? (
          <>
            <span><i className="interactive-map__swatch interactive-map__swatch--zone" />เขตสุขภาพ</span>
            <span><i className="interactive-map__swatch interactive-map__swatch--selected" />เขตที่เลือก</span>
          </>
        ) : !districtBoundaries ? (
          <>
            <span><i className="interactive-map__swatch" style={{ background: selectedAgencyColor }} />สีของ {selectedAgencyName}</span>
            <span><i className="interactive-map__swatch" style={{ background: "#ffffff" }} />เส้นแบ่งจังหวัด คลิกเพื่อดูรายอำเภอ</span>
          </>
        ) : (
          <>
            <span>
              <i
                className="interactive-map__swatch"
                style={{ background: selectedIssue ? selectedIssueColor : "linear-gradient(90deg, #e11d48, #2563eb, #f59e0b, #16a34a, #7c3aed)" }}
              />
              {selectedIssue ? `พื้นที่ที่มี ${selectedIssue}` : "สีของประเด็นหลักในพื้นที่"}
            </span>
            <span><i className="interactive-map__swatch" style={{ background: "#e2e8f0" }} />ไม่มีข้อมูล/ไม่พบประเด็น</span>
            <span><i className="interactive-map__swatch interactive-map__swatch--district" />พื้นที่ที่เลือก</span>
          </>
        )}
      </div>
    </div>
  );
}
