import { useState } from "react";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import Button from "../ui/button/Button";

export default function RequestForm() {
  const [formData, setFormData] = useState({
    productName: "",
    quantity: "",
    unit: "",
    productLink: "",
    priceMin: "",
    priceMax: "",
    deliveryAddress: "",
    deliveryDate: "",
    phone: "",
    email: "",
    notes: "",
    urgent: false,
  });

  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type, checked } = e.target as HTMLInputElement;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    // Basic validation
    if (!formData.productName || !formData.email || !formData.phone) {
      alert("Please fill in the required fields (Product Name, Phone, Email)");
      setSubmitting(false);
      return;
    }

    console.log("📝 Request Submitted:", { ...formData, files });

    // Placeholder for Supabase integration
    setTimeout(() => {
      setSubmitting(false);
      alert("Request submitted successfully! (frontend test)");
    }, 1000);
  };

  return (
    <div className="p-6 bg-white border border-gray-200 rounded-2xl dark:bg-gray-900 dark:border-gray-700">
      <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-white/90">
        New Procurement Request
      </h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Product Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <Label>Product Name *</Label>
            <Input name="productName" value={formData.productName} onChange={handleChange} required />
          </div>

          <div>
            <Label>Quantity</Label>
            <Input name="quantity" value={formData.quantity} onChange={handleChange} />
          </div>

          <div>
            <Label>Unit</Label>
            <Input name="unit" value={formData.unit} onChange={handleChange} placeholder="e.g. pcs, kg, box" />
          </div>

          <div>
            <Label>Product Link</Label>
            <Input name="productLink" value={formData.productLink} onChange={handleChange} />
          </div>

          <div>
            <Label>Min Price</Label>
            <Input name="priceMin" value={formData.priceMin} onChange={handleChange} />
          </div>

          <div>
            <Label>Max Price</Label>
            <Input name="priceMax" value={formData.priceMax} onChange={handleChange} />
          </div>
        </div>

        {/* Delivery Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <Label>Delivery Address</Label>
            <Input name="deliveryAddress" value={formData.deliveryAddress} onChange={handleChange} />
          </div>

          <div>
            <Label>Delivery Date</Label>
            <Input type="date" name="deliveryDate" value={formData.deliveryDate} onChange={handleChange} />
          </div>

          <div>
            <Label>Phone *</Label>
            <Input name="phone" value={formData.phone} onChange={handleChange} required />
          </div>

          <div>
            <Label>Email *</Label>
            <Input type="email" name="email" value={formData.email} onChange={handleChange} required />
          </div>
        </div>

        {/* Extra Info */}
        <div>
          <Label>Notes / Additional Details</Label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            className="w-full mt-1 rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300"
            rows={4}
          />
        </div>

        {/* File Upload */}
        <div>
          <Label>Upload Reference Files</Label>
          <input
            type="file"
            multiple
            onChange={handleFileChange}
            className="block w-full mt-2 text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 
              file:rounded-full file:border-0 file:text-sm file:font-semibold 
              file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100
              dark:file:bg-gray-800 dark:file:text-gray-300"
          />
          {files.length > 0 && (
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {files.length} file(s) selected
            </p>
          )}
        </div>

        {/* Urgent Checkbox */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name="urgent"
            checked={formData.urgent}
            onChange={handleChange}
            className="w-4 h-4 accent-blue-600 rounded"
          />
          <Label>Mark as urgent</Label>
        </div>

        {/* Submit */}
        <div className="pt-4">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Request"}
          </Button>
        </div>
      </form>
    </div>
  );
}
