import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "../ui/table";
import Badge from "../ui/badge/Badge";
import { useState } from "react";

// Dummy data for now — will be replaced with Supabase data later
const sampleRequests = [
  {
    id: 1,
    product_name: "MacBook Pro 16”",
    category: "Electronics",
    price_min: 1200000,
    price_max: 1400000,
    currency: "NGN",
    status: "pending",
    created_at: "2025-10-21T09:00:00Z",
  },
  {
    id: 2,
    product_name: "Office Chairs (x10)",
    category: "Furniture",
    price_min: 300000,
    price_max: 400000,
    currency: "NGN",
    status: "approved",
    created_at: "2025-10-19T14:30:00Z",
  },
  {
    id: 3,
    product_name: "Printer Ink",
    category: "Stationery",
    price_min: 15000,
    price_max: 18000,
    currency: "NGN",
    status: "declined",
    created_at: "2025-10-17T11:00:00Z",
  },
];

export default function RequestsDashboard() {
  const [requests] = useState(sampleRequests);

  // Map statuses to badge colors
  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "success";
      case "declined":
        return "error";
      default:
        return "warning";
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-sm">
      <h2 className="text-lg font-semibold mb-4 text-gray-800">
        Procurement Requests
      </h2>

      <div className="overflow-x-auto">
        <Table className="border border-gray-200 rounded-lg">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left">
              <TableCell isHeader className="p-3 font-semibold">
                Product
              </TableCell>
              <TableCell isHeader className="p-3 font-semibold">
                Category
              </TableCell>
              <TableCell isHeader className="p-3 font-semibold">
                Price Range
              </TableCell>
              <TableCell isHeader className="p-3 font-semibold">
                Date
              </TableCell>
              <TableCell isHeader className="p-3 font-semibold">
                Status
              </TableCell>
            </TableRow>
          </TableHeader>

          <TableBody>
            {requests.map((req) => (
              <TableRow key={req.id} className="border-t hover:bg-gray-50">
                <TableCell className="p-3">{req.product_name}</TableCell>
                <TableCell className="p-3 text-gray-600">
                  {req.category}
                </TableCell>
                <TableCell className="p-3 text-gray-600">
                  {req.currency} {req.price_min.toLocaleString()} -{" "}
                  {req.price_max.toLocaleString()}
                </TableCell>
                <TableCell className="p-3 text-gray-600">
                  {new Date(req.created_at).toLocaleDateString()}
                </TableCell>
                <TableCell className="p-3">
                  <Badge
                    color={getStatusColor(req.status)}
                    variant="light"
                    size="sm"
                  >
                    {req.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
