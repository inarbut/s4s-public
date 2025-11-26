"use client";
import { useState } from "react";
export default function NovaPoshtaForm() {
  const [city, setCity] = useState("");
  const [citySuggestions, setCitySuggestions] = useState<string[]>([]);
  const [selectedCityRef, setSelectedCityRef] = useState<string | null>(null);
  const [department, setDepartment] = useState("");
  const [departments, setDepartments] = useState<string[]>([]);
  const NOVA_API_KEY = process.env.NOVA_POSHTA_API_KEY;
  async function fetchCities(query: string) {
    if (!query) return;
    const res = await fetch("https://api.novaposhta.ua/v2.0/json/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: NOVA_API_KEY,
        modelName: "Address",
        calledMethod: "searchSettlements",
        methodProperties: {
          CityName: query,
          Limit: 5,
        },
      }),
    });
    const data = await res.json();
    setCitySuggestions(
      data.data[0]?.Addresses?.map((c: any) => ({
        name: c.Present,
        ref: c.DeliveryCity,
      })) || []
    );
  }
  async function fetchDepartments(cityRef: string) {
    const res = await fetch("https://api.novaposhta.ua/v2.0/json/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: NOVA_API_KEY,
        modelName: "AddressGeneral",
        calledMethod: "getWarehouses",
        methodProperties: {
          CityRef: cityRef,
        },
      }),
    });
    const data = await res.json();
    setDepartments(data.data?.map((d: any) => d.Description) || []);
  }
  return (
    <div className="mb-6">
      <label className="block mb-2 font-semibold">Місто</label>
      <input
        type="text"
        value={city}
        onChange={(e) => {
          setCity(e.target.value);
          setSelectedCityRef(null);
          fetchCities(e.target.value);
        }}
        className="border px-3 py-2 rounded w-full mb-2"
        placeholder="Введіть місто"
        autoComplete="off"
      />
      {citySuggestions.length > 0 && (
        <ul className="bg-white border rounded shadow mb-2">
          {citySuggestions.map((c: any, idx) => (
            <li
              key={idx}
              className="px-3 py-1 cursor-pointer hover:bg-gray-100"
              onClick={() => {
                setCity(c.name);
                setSelectedCityRef(c.ref);
                setCitySuggestions([]);
                fetchDepartments(c.ref);
              }}
            >
              {c.name}
            </li>
          ))}
        </ul>
      )}
      {selectedCityRef && (
        <>
          <label className="block mb-2 font-semibold">Відділення</label>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="border px-3 py-2 rounded w-full mb-2"
            placeholder="Введіть/оберіть відділення"
            list="departments"
          />
          <datalist id="departments">
            {departments.map((d, idx) => (
              <option key={idx} value={d} />
            ))}
          </datalist>
        </>
      )}
    </div>
  );
}