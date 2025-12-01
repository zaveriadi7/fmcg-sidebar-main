"use client";
import React, { useEffect, useState } from "react";

const Tests = () => {
  const [getdata, setData] = useState("");
  useEffect(() => {
    const fetchfastdata = async () => {
      const res = await fetch("http://127.0.0.1:8000/item/0");
      const data = await res.json();
      setData(data);
    };
    fetchfastdata();
  }, []);
  return <div>
    {JSON.stringify(getdata)}
  </div>;
};

export default Tests;
