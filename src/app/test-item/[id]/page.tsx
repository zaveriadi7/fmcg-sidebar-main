"use client";
import { getItemDetails } from "@/lib/lib";
import React, { useEffect, useState, use } from "react";

const PageId = ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = use(params);
  const [idData, setId] = useState<any>(null);
  const [isLoading, setloading] = useState<boolean>(true);
  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getItemDetails(id);
        setId(data);
      } catch (error) {
        console.error("Error fetching item details:", error);
      } finally {
        setloading(false);
      }
    };
    fetchData();
  }, [id]);
  if (isLoading) {
    return <div>Loading......</div>
  }
  return <div>{JSON.stringify(idData.item)}</div>;
};

export default PageId;
