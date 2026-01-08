import {
  Card,
  CardHeader,
  CardFooter,
  Media,
  Pagination,
  PaginationItem,
  PaginationLink,
  Table,
  Container,
  Row,
  Input,
  Button
} from "reactstrap";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "components/Headers/HeaderRecipeList.js";

const Recipes = () => {
  const [data, setData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [sortOrder, setSortOrder] = useState('name_asc');
  const [hoveredImage, setHoveredImage] = useState(null);
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 });
  const apiDomain = process.env.REACT_APP_PUBLIC_DOMAIN;
  const navigate = useNavigate();

  const fetchTotalRecords = async (keyword = '') => {
    try {
      const response = await fetch(`${apiDomain}/api/recipe/total?search=${keyword}`);
      if (!response.ok) {
        throw new Error("Lỗi khi lấy tổng số bản ghi");
      }
      const result = await response.json();
      setTotalPages(Math.ceil(result.total / itemsPerPage));
    } catch (error) {
      console.error("Error fetching total records: ", error);
      setError(error.message);
    }
  };

  const fetchData = async (page = 1, limit = itemsPerPage, keyword = '', sort = sortOrder) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${apiDomain}/api/recipe/?page=${page}&limit=${limit}&search=${keyword}&sort=${sort}`
      );
      if (!response.ok) {
        throw new Error("Lỗi khi lấy dữ liệu");
      }
      const result = await response.json();
      setData(result || []);
      fetchTotalRecords(keyword);
    } catch (error) {
      console.error("Error fetching data: ", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(currentPage, itemsPerPage, searchKeyword, sortOrder);
  }, [currentPage, itemsPerPage, searchKeyword, sortOrder]);

  const paginate = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const handleMouseEnter = (event, image) => {
    setHoveredImage(image);
    const rect = event.target.getBoundingClientRect();
    setPopupPosition({
      top: rect.top,
      left: rect.right - 220,
    });
  };

  const handleMouseLeave = () => {
    setHoveredImage(null);
  };

  const handleSearchChange = (event) => {
    setSearchKeyword(event.target.value);
    setCurrentPage(1);
  };

  const handleSortChange = (event) => {
    setSortOrder(event.target.value);
    setCurrentPage(1);
  };

  const handleAddRecipe = (e) => {
    e.preventDefault();
    navigate('/admin/recipes/add-recipe');
  };

  const handleUpdateRecipe = (id) => {
    navigate(`/admin/recipes/update-recipe/${id}`);
  };

  const handleDeleteRecipe = async (id) => {
    const isConfirmed = window.confirm("Are you sure you want to delete this recipe?");
    if (!isConfirmed) return;

    try {
      const accessToken = localStorage.getItem("access_token");
      const response = await fetch(`${apiDomain}/api/recipe/delete/${id}`, {
        method: "DELETE",
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });

      if (!response.ok) {
        window.alert("Can't delete this recipe. Please try again");
      } else {
        window.alert("Recipe deleted successfully");
        fetchData(currentPage, itemsPerPage, searchKeyword);
      }
    } catch (error) {
      console.error("Error deleting recipe: ", error);
      setError("Failed to delete recipe");
    }
  };

  return (
    <>
      <Header />
      <Container className="mt--7" fluid>
        <Row>
          <div className="col">
            <Card className="shadow ">
              <CardHeader className="border-0">
                <div className="d-flex justify-content-between align-items-center">
                  <h3 className="mb-0">Recipes</h3>
                  <Button color="success" onClick={handleAddRecipe} className="mb-3">
                    Add Recipe
                  </Button>
                </div>
                <div className="d-flex justify-content-between mt-3">
                  <Input
                    type="text"
                    placeholder="Search..."
                    value={searchKeyword}
                    onChange={handleSearchChange}
                    style={{ flex: 1, marginRight: '10px' }}
                  />
                  <Input
                    type="select"
                    value={sortOrder}
                    onChange={handleSortChange}
                    style={{ width: '200px' }}
                  >
                    <option value="name_asc">Sort A-Z</option>
                    <option value="name_desc">Sort Z-A</option>
                  </Input>
                </div>
              </CardHeader>

              {/* Table */}
              <div className="fixed-table-container">
                <Table className="align-items-center table-flush" responsive>
                  <thead className="thead-light">
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Image</th>
                      <th scope="col">Status</th>
                      <th scope="col">Summary</th>
                      <th scope="col">Update</th>
                      <th scope="col">Delete</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      Array.from({ length: 10 }).map((_, index) => (
                        <tr key={index} className="skeleton-row">
                          <td><div className="skeleton skeleton-text" /></td>
                          <td><div className="skeleton skeleton-image" /></td>
                          <td><div className="skeleton skeleton-text" /></td>
                          <td><div className="skeleton skeleton-text" /></td>
                          <td><div className="skeleton skeleton-text" /></td>
                          <td><div className="skeleton skeleton-text" /></td>
                        </tr>
                      ))
                    ) : error ? (
                      <tr>
                        <td colSpan="6" className="text-center text-danger">
                          {error}
                        </td>
                      </tr>
                    ) : data && data.length > 0 ? (
                      data.map((item) => (
                        <tr key={item.id_recipe}>
                          <td>{item.name_recipe}</td>
                          <td>
                            <Media>
                              <a href="#pablo" onClick={(e) => e.preventDefault()}>
                                <img
                                  alt={item.name_recipe}
                                  src={`${apiDomain}/api/file/get-file/recipes/${item.image}`}
                                  style={{ width: "50px", height: "50px", borderRadius: "5px" }}
                                  onMouseEnter={(e) =>
                                    handleMouseEnter(e, `${apiDomain}/api/file/get-file/recipes/${item.image}`)
                                  }
                                  onMouseLeave={handleMouseLeave}
                                />
                              </a>
                            </Media>
                          </td>
                          <td>{item.status}</td>
                          <td>
                            <div style={{
                              maxWidth: '300px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }} title={item.summary}>
                              {item.summary}
                            </div>
                          </td>
                          <td>
                            <Button color="primary" size="sm" onClick={() => handleUpdateRecipe(item.id_recipe)}>
                              Update
                            </Button>
                          </td>
                          <td>
                            <Button color="danger" size="sm" onClick={() => handleDeleteRecipe(item.id_recipe)}>
                              Delete
                            </Button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="text-center">There is no data to display</td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>

              {/* Pagination */}
              <CardFooter className="py-4 fixed-footer">
                <nav aria-label="...">
                  <Pagination className="pagination justify-content-end mb-0">
                    {Array.from({ length: totalPages }, (_, index) => (
                      <PaginationItem key={index} active={currentPage === index + 1}>
                        <PaginationLink onClick={() => paginate(index + 1)}>
                          {index + 1}
                        </PaginationLink>
                      </PaginationItem>
                    ))}
                  </Pagination>
                </nav>
              </CardFooter>
            </Card>
          </div>
        </Row>
      </Container>

      {/* Image Preview Popup */}
      {hoveredImage && (
        <div className="popup" style={{ top: popupPosition.top, left: popupPosition.left }}>
          <img src={hoveredImage} alt="Popup" className="popup-image" />
        </div>
      )}
    </>
  );
};

export default Recipes;
